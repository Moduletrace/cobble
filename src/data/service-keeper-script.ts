/**
 * The protocol (`desired.json`) this script reads. The app writes it; a
 * script older than the app refuses rather than guessing, and the next
 * check rewrites the script.
 */
export const ServiceKeeperProtocol = 1;

/**
 * Bump with every change to `ServiceKeeperScript`: every service restarts
 * once with the new script.
 */
export const ServiceKeeperVersion = "1";

/**
 * The process keeper the app runs on a computer for its services
 * (`syncServices`, every minute), as the account they run as. It reads
 * `desired.json` beside itself (each service's command, folders, version,
 * restart policy and health check, plus which to restart and which to
 * forget), keeps exactly those running and starts nothing else, checks
 * each one's health, starts a dead or unhealthy one again by its policy
 * (waiting longer after each crash in a row), stops what is no longer
 * wanted, and prints one JSON line: what each is doing and why. Safe to
 * run again and again, and by hand.
 *
 * Each service's state (`<id>.json`), envs (`<id>.env.json`), log
 * (`<id>.log`) and last exit code (`<id>.exit`) sit beside it. The
 * command runs under a small bash wrapper that writes its exit code, so a
 * later check knows how it ended.
 */
export const ServiceKeeperScript = String.raw`#!/usr/bin/env python3
"""Cobble's service keeper (protocol PROTOCOL_PLACEHOLDER).

Keeps the services in desired.json beside this script running and
healthy. Started by the app every minute; running it by hand is safe.
Prints one JSON line.
"""

import fcntl
import json
import os
import signal
import socket
import subprocess
import time
import urllib.error
import urllib.request

MARKER = "COBBLE_SERVICE"
PROTOCOL = PROTOCOL_PLACEHOLDER
BASE = os.path.dirname(os.path.abspath(__file__))
# A run that stayed up this long ends a crash streak.
STABLE_MS = 10 * 60 * 1000
WRAPPER = 'bash -lc "$1"; code=$?; echo "$code" > "$2"; exit "$code"'


def now_ms():
    return int(time.time() * 1000)


def read_json(path, default=None):
    try:
        with open(path, "r", encoding="utf-8") as handle:
            return json.load(handle)
    except Exception:
        return default


def write_json(path, value):
    temporary = path + ".tmp"
    with open(temporary, "w", encoding="utf-8") as handle:
        json.dump(value, handle)
    os.replace(temporary, path)


def remove(path):
    try:
        os.remove(path)
    except Exception:
        pass


def state_path(service_id):
    return os.path.join(BASE, "%s.json" % service_id)


def env_path(service_id):
    return os.path.join(BASE, "%s.env.json" % service_id)


def log_path(service_id):
    return os.path.join(BASE, "%s.log" % service_id)


def exit_path(service_id):
    return os.path.join(BASE, "%s.exit" % service_id)


def marked(pid, service_id):
    """Whether this pid carries this service's marker, so a pid the
    container reused for something else is never mistaken for it."""
    try:
        with open("/proc/%d/environ" % pid, "rb") as handle:
            return ("%s=%s" % (MARKER, service_id)).encode() in handle.read().split(b"\0")
    except Exception:
        return False


def alive(state, service_id):
    pid = state.get("pid") if isinstance(state, dict) else None
    if not isinstance(pid, int) or isinstance(pid, bool) or pid <= 1:
        return None
    try:
        os.kill(pid, 0)
    except Exception:
        return None
    try:
        with open("/proc/%d/stat" % pid, "r") as handle:
            if handle.read().split(")")[-1].split()[0] == "Z":
                return None
    except Exception:
        pass
    return pid if marked(pid, service_id) else None


def log_tail(service_id, chars):
    try:
        with open(log_path(service_id), "rb") as handle:
            handle.seek(0, os.SEEK_END)
            size = handle.tell()
            handle.seek(max(0, size - chars * 4))
            text = handle.read().decode("utf-8", "replace").strip()
    except Exception:
        return ""
    return text[-chars:]


def read_exit(service_id):
    try:
        with open(exit_path(service_id), "r") as handle:
            return int(handle.read().strip())
    except Exception:
        return None


def stop(service_id, state, stop_ms):
    """Ends the service and its whole process group."""
    pid = alive(state, service_id)
    if not pid:
        return
    deadline = time.time() + max(1, stop_ms / 1000.0)
    try:
        os.killpg(pid, signal.SIGTERM)
    except Exception:
        pass
    while time.time() < deadline:
        if not alive(state, service_id):
            return
        time.sleep(0.1)
    try:
        os.killpg(pid, signal.SIGKILL)
    except Exception:
        pass
    time.sleep(0.2)


def health(service, env, cwd):
    """(passed, what it said). A service with no check is healthy while
    it runs."""
    check = service.get("health") or {}
    kind = check.get("type") or "none"
    timeout = max(1, int(check.get("timeout") or 5))
    target = str(check.get("target") or "").strip()
    port = service.get("port")
    try:
        if kind == "http":
            if target.startswith("http://") or target.startswith("https://"):
                url = target
            else:
                if not port:
                    return (False, "No port to check: give the service its port or a full URL.")
                url = "http://127.0.0.1:%s%s" % (port, target if target.startswith("/") else "/" + target)
            request = urllib.request.Request(url, method="GET")
            try:
                with urllib.request.urlopen(request, timeout=timeout) as response:
                    return (response.status < 400, "GET %s answered %s" % (url, response.status))
            except urllib.error.HTTPError as error:
                return (False, "GET %s answered %s" % (url, error.code))
        if kind == "tcp":
            check_port = int(target) if target else int(port or 0)
            if not check_port:
                return (False, "No port to check: give the service its port.")
            with socket.create_connection(("127.0.0.1", check_port), timeout=timeout):
                return (True, "Port %s accepts connections" % check_port)
        if kind == "command":
            result = subprocess.run(
                ["bash", "-lc", target],
                cwd=cwd,
                env=env,
                stdin=subprocess.DEVNULL,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                timeout=timeout,
            )
            said = result.stdout.decode("utf-8", "replace").strip()[-300:]
            return (result.returncode == 0, "Exit %s%s" % (result.returncode, (": " + said) if said else ""))
    except subprocess.TimeoutExpired:
        return (False, "The check took longer than %ss" % timeout)
    except Exception as error:
        return (False, str(error)[:300])
    return (True, "")


def pick_cwd(service):
    cwds = service.get("cwds") or []
    return next((folder for folder in cwds if os.path.isdir(folder)), None)


def start(service, env, log_max):
    """Starts it; returns (pid or None, error or None)."""
    service_id = service["id"]
    cwd = pick_cwd(service)
    if cwd is None:
        return (None, "Its folder isn't there: %s" % " or ".join(service.get("cwds") or []))
    log = log_path(service_id)
    try:
        if os.path.getsize(log) > log_max:
            with open(log, "rb") as handle:
                handle.seek(-(log_max // 2), os.SEEK_END)
                kept = handle.read()
            with open(log, "wb") as handle:
                handle.write(kept)
    except OSError:
        pass
    remove(exit_path(service_id))
    output = open(log, "ab", buffering=0)
    try:
        output.write(("\n--- started %s ---\n" % time.strftime("%Y-%m-%d %H:%M:%S")).encode())
        child = subprocess.Popen(
            ["bash", "-c", WRAPPER, "cobble-service", service["command"], exit_path(service_id)],
            cwd=cwd,
            env=env,
            stdin=subprocess.DEVNULL,
            stdout=output,
            stderr=subprocess.STDOUT,
            start_new_session=True,
            close_fds=True,
        )
    except Exception as error:
        return (None, "It couldn't start: %s" % error)
    finally:
        output.close()

    # A login shell can still be reading its profiles when the first look
    # happens, so give a process that exits soon a moment to be seen.
    deadline = time.time() + 1.5
    code = child.poll()
    while code is None and time.time() < deadline:
        time.sleep(0.1)
        code = child.poll()
    if code is not None:
        tail = log_tail(service_id, 400)
        return (None, "It exited at once (code %s)%s" % (code, (": " + tail) if tail else "."))
    return (child.pid, None)


def backoff_ms(streak, backoff_max):
    if streak <= 1:
        return 0
    return min(backoff_max, 15000 * (2 ** (streak - 2)))


def keep(service, restart, stop_ms, log_max, backoff_max):
    service_id = service["id"]
    version = service.get("version") or ""
    policy = service.get("restart_policy") or "always"
    failures_allowed = max(1, int((service.get("health") or {}).get("failures") or 3))
    state = read_json(state_path(service_id), {}) or {}
    env = dict(os.environ)
    extra = read_json(env_path(service_id), {}) or {}
    if isinstance(extra, dict):
        for key, value in extra.items():
            env[str(key)] = str(value)
    env[MARKER] = str(service_id)

    result = {
        "id": service_id,
        "pid": None,
        "status": "unknown",
        "started_at": state.get("started_at"),
        "exit_code": state.get("exit_code"),
        "restarts": int(state.get("restarts") or 0),
        "healthy_at": state.get("healthy_at"),
        "health_output": state.get("health_output"),
        "error": None,
    }

    def save():
        write_json(state_path(service_id), state)

    def launch(reason_restart):
        if reason_restart:
            state["restarts"] = int(state.get("restarts") or 0) + 1
        pid, error = start(service, env, log_max)
        state["version"] = version
        state["held"] = False
        state["fails"] = 0
        if pid:
            state["pid"] = pid
            state["started_at"] = now_ms()
            state["exit_code"] = None
            state["error"] = None
            save()
            result.update(
                {
                    "pid": pid,
                    "status": "starting" if (service.get("health") or {}).get("type", "none") != "none" else "running",
                    "started_at": state["started_at"],
                    "exit_code": None,
                    "restarts": int(state.get("restarts") or 0),
                }
            )
            return
        streak = int(state.get("streak") or 0) + 1
        state["streak"] = streak
        state["pid"] = None
        state["error"] = error
        state["next_start_at"] = now_ms() + backoff_ms(streak + 1, backoff_max)
        save()
        result.update({"status": "failed", "error": error, "restarts": int(state.get("restarts") or 0)})

    manual = service_id in restart
    if manual:
        state["restarts"] = 0
        state["streak"] = 0
        state["next_start_at"] = 0

    pid = alive(state, service_id)

    if pid and (manual or state.get("version") != version):
        stop(service_id, state, stop_ms)
        state["pid"] = None
        launch(False)
        return result

    if pid:
        result["pid"] = pid
        if int(state.get("started_at") or 0) and now_ms() - int(state.get("started_at") or 0) > STABLE_MS:
            state["streak"] = 0
        passed, said = health(service, env, pick_cwd(service))
        state["health_output"] = said
        result["health_output"] = said
        if passed:
            state["fails"] = 0
            state["healthy_at"] = now_ms()
            result["healthy_at"] = state["healthy_at"]
            result["status"] = "running"
            save()
            return result
        fails = int(state.get("fails") or 0) + 1
        state["fails"] = fails
        if fails < failures_allowed:
            result["status"] = "running" if state.get("healthy_at") and int(state.get("healthy_at") or 0) > int(state.get("started_at") or 0) else "starting"
            save()
            return result
        if policy == "never":
            result["status"] = "unhealthy"
            result["error"] = "Its health check failed %s times in a row: %s" % (fails, said)
            save()
            return result
        stop(service_id, state, stop_ms)
        state["pid"] = None
        state["streak"] = int(state.get("streak") or 0) + 1
        launch(True)
        if result["status"] != "failed":
            result["error"] = "Restarted after %s failed health checks in a row: %s" % (fails, said)
        return result

    # Not running.
    if state.get("pid"):
        # It was running and ended since the last check.
        code = read_exit(service_id)
        state["pid"] = None
        state["exit_code"] = code
        ran_ms = now_ms() - int(state.get("started_at") or now_ms())
        if ran_ms > STABLE_MS:
            state["streak"] = 0
        state["streak"] = int(state.get("streak") or 0) + 1
        tail = log_tail(service_id, 300)
        state["error"] = "It exited (code %s)%s" % ("unknown" if code is None else code, (": " + tail) if tail else ".")
        clean = code == 0
        if policy == "never" or (policy == "on-failure" and clean):
            state["held"] = True
            state["version"] = version
        else:
            state["next_start_at"] = now_ms() + backoff_ms(int(state["streak"]), backoff_max)
        save()

    result["exit_code"] = state.get("exit_code")

    if state.get("held") and state.get("version") == version and not manual:
        code = state.get("exit_code")
        result["status"] = "exited" if code == 0 else "failed"
        result["error"] = state.get("error")
        return result

    if not state.get("version") and not state.get("started_at"):
        # Never started here.
        launch(False)
        return result

    wait = int(state.get("next_start_at") or 0) - now_ms()
    if wait > 0 and not manual and state.get("version") == version:
        result["status"] = "backoff"
        result["error"] = "%s Starting it again in %ss." % (state.get("error") or "It stopped.", int(wait / 1000) + 1)
        return result

    previous = state.get("error")
    launch(bool(state.get("started_at")) and not manual and state.get("version") == version)
    if result["status"] != "failed" and previous and not manual:
        result["error"] = "Started again. %s" % previous
    return result


def main():
    payload = read_json(os.path.join(BASE, "desired.json"), None)
    if not isinstance(payload, dict) or payload.get("protocol") != PROTOCOL:
        return {
            "ok": False,
            "services": [],
            "error": "The app and this computer's service keeper don't match; the next check writes it again.",
        }

    lock = open(os.path.join(BASE, "lock"), "w")
    try:
        deadline = time.time() + 20
        while True:
            try:
                fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
                break
            except OSError:
                if time.time() > deadline:
                    return {"ok": False, "services": [], "error": "Another check was still running."}
                time.sleep(0.2)
    except Exception:
        pass

    stop_ms = int(payload.get("stop_ms") or 10000)
    log_max = int(payload.get("log_max_bytes") or 1048576)
    backoff_max = int(payload.get("backoff_max_ms") or 600000)
    restart = set(int(value) for value in (payload.get("restart") or []))
    forget = set(int(value) for value in (payload.get("forget") or []))
    wanted = {}
    for service in payload.get("services") or []:
        try:
            wanted[int(service["id"])] = service
        except Exception:
            continue

    results = []
    for service_id in sorted(wanted):
        try:
            results.append(keep(wanted[service_id], restart, stop_ms, log_max, backoff_max))
        except Exception as error:
            results.append({"id": service_id, "pid": None, "status": "failed", "error": str(error)[:400]})

    seen = set()
    for name in os.listdir(BASE):
        stem = None
        for suffix in (".env.json", ".json", ".exit", ".log"):
            if name.endswith(suffix) and name != "desired.json":
                stem = name[: -len(suffix)]
                break
        if stem is None:
            continue
        try:
            service_id = int(stem)
        except ValueError:
            continue
        if service_id in wanted or service_id in seen:
            continue
        seen.add(service_id)
        stop(service_id, read_json(state_path(service_id), {}) or {}, stop_ms)
        remove(state_path(service_id))
        remove(env_path(service_id))
        remove(exit_path(service_id))
        if service_id in forget:
            remove(log_path(service_id))

    return {"ok": True, "services": results}


if __name__ == "__main__":
    try:
        print(json.dumps(main()))
    except Exception as error:
        print(json.dumps({"ok": False, "services": [], "error": str(error)}))
`.replaceAll("PROTOCOL_PLACEHOLDER", String(ServiceKeeperProtocol));
