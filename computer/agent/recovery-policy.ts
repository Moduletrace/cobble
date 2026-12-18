export function recoveryPolicy() {
    let cdp = 0, bridge = 0;
    return ({ browser_ok, bridge_ok }: { browser_ok: boolean; bridge_ok: boolean }) => {
        cdp = browser_ok ? 0 : cdp + 1;
        bridge = bridge_ok && browser_ok ? 0 : bridge + 1;
        if (cdp >= 4) {
            cdp = bridge = 0;
            return "browser";
        }
        if (bridge >= 2 && cdp <= 2) {
            bridge = 0;
            return "mcp";
        }
    };
}
