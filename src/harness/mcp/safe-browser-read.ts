export default function safeBrowserRead({ name, args }: { name: string; args: unknown }) {
    if (name === "browser_tabs") return (args as { action?: string })?.action === "list";
    return ["browser_snapshot", "browser_find", "browser_console_messages", "browser_network_requests"].includes(name);
}
