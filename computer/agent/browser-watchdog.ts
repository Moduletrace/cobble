import { checkBrowser } from "./check-browser";
import { checkBridge } from "./check-bridge";
import { recoveryPolicy } from "./recovery-policy";
import log from "./log";
import { AgentState } from "./agent-state";
import { killGroup, type Supervised } from "./supervise-process";

/** Only one check in flight. A process replaced during a check is left alone. */
export function watchBrowser({ browser, mcp, cdp_port, mcp_port }: {
    browser: Supervised;
    mcp: Supervised;
    cdp_port: number;
    mcp_port: number;
}): Supervised {
    const decide = recoveryPolicy();
    let stopped = false, busy = false;
    let previous = browser.pid();
    const timers = new Set<NodeJS.Timeout>();
    function restart({ service }: { service: Supervised }) {
        const pid = service.pid();
        if (!pid) return;
        killGroup({ pid, signal: "SIGTERM" });
        const timer = setTimeout(() => {
            timers.delete(timer);
            if (service.pid() === pid) killGroup({ pid, signal: "SIGKILL" });
        }, 5000);
        timers.add(timer);
    }
    const interval = setInterval(async () => {
        if (busy) return;
        busy = true;
        try {
            const pid = browser.pid(), bridge = mcp.pid();
            if (!pid || !bridge) return;
            const [cdp_ok, mcp_ok] = await Promise.all([
                checkBrowser({ port: cdp_port }).catch(() => false), checkBridge({ port: mcp_port }).catch(() => false),
            ]);
            if (stopped || pid !== browser.pid() || bridge !== mcp.pid()) return;
            AgentState.cdp_responsive = cdp_ok;
            AgentState.mcp_responsive = mcp_ok;
            const changed = previous !== pid;
            previous = pid;
            if (changed) decide({ browser_ok: true, bridge_ok: true });
            const action = changed ? "mcp" : decide({ browser_ok: cdp_ok, bridge_ok: mcp_ok });
            if (!action) return;
            log({ name: "browser", message: "Restarting " + action + " (DevTools " + cdp_ok + ", MCP " + mcp_ok + ")" });
            if (action === "browser") restart({ service: browser });
            else restart({ service: mcp });
        } finally {
            busy = false;
        }
    }, 15000);
    return { pid: () => undefined, stop: async () => {
        stopped = true;
        clearInterval(interval);
        for (const timer of timers) clearTimeout(timer);
    } };
}
