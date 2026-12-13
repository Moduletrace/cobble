import createKeyLock from "@/src/utils/create-key-lock";

/**
 * One SSH browser job per computer at a time in this process: an install,
 * a check, a start or a removal (`setupSshBrowser`, `ensureSshBrowser`), so
 * two runs never start Playwright MCP side by side (the second would stop
 * the first through its pid file) and nothing starts it mid-removal.
 */
const sshBrowserLock = createKeyLock();

export default sshBrowserLock;
