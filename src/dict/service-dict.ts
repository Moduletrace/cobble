/**
 * A service: a process the app keeps running on a computer (an HTTP
 * server, a worker, a daemon), started by a keeper script the
 * `sync-services` cron runs there every minute (`ServiceKeeperScript`).
 * It runs as a bot's own account inside that bot's folder, or, picked by
 * a super admin, as the computer's main user (gem, with sudo).
 */

/**
 * How the keeper decides a running service is well: `none` (alive is
 * well), `http` (a GET answering 2xx or 3xx), `tcp` (a port accepting a
 * connection) or `command` (a shell command exiting 0).
 */
export const ServiceHealthChecks = [
    { title: "None (running is healthy)", value: "none" },
    { title: "HTTP request", value: "http" },
    { title: "TCP port", value: "tcp" },
    { title: "Command", value: "command" },
] as const;

export type ServiceHealthCheck = (typeof ServiceHealthChecks)[number]["value"];

/**
 * What the keeper does when a service ends or keeps failing its health
 * check: `always` starts it again whatever happened, `on-failure` only
 * after a non-zero exit or failed checks (a clean exit stays stopped),
 * `never` only reports it.
 */
export const ServiceRestartPolicies = [
    { title: "Always", value: "always" },
    { title: "On failure", value: "on-failure" },
    { title: "Never", value: "never" },
] as const;

export type ServiceRestartPolicy = (typeof ServiceRestartPolicies)[number]["value"];

/**
 * A service's state as the last check found it.
 */
export const ServiceStatuses = [
    { title: "Unknown", value: "unknown" },
    { title: "Starting", value: "starting" },
    { title: "Running", value: "running" },
    { title: "Unhealthy", value: "unhealthy" },
    { title: "Waiting to restart", value: "backoff" },
    { title: "Exited", value: "exited" },
    { title: "Failed", value: "failed" },
    { title: "Stopped", value: "stopped" },
] as const;

export type ServiceStatus = (typeof ServiceStatuses)[number]["value"];

/**
 * Where a bot's services keep their keeper, state, envs and logs: a
 * folder in the bot's own, so it outlives a recreated container and
 * belongs to the account they run as. A main-user service keeps them in
 * the computer's workspace (`ServiceMainBaseDir`).
 */
export const ServiceBotDir = ".cobble/services";

/**
 * The main user's services' folder, in the computer's workspace root.
 */
export const ServiceMainDir = ".cobble/services";

/**
 * The env var a service's process carries, naming it, so a pid docker
 * reused is never mistaken for it.
 */
export const ServiceMarkerEnv = "COBBLE_SERVICE";
