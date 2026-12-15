import BunSQLite from "@moduletrace/bun-sqlite";
import { AppData } from "@/src/data/app-data";
import type { SshBrowserState } from "@/src/dict/computer-dict";
import pushComputerUpdate from "./push-computer-update";

type Params = {
    computer_id: number | string;
    state: SshBrowserState;
    /**
     * What the install printed, kept to its end (`AppData.SshBrowserLogChars`).
     */
    log?: string | null;
    root_command?: string | null;
    /**
     * The server's browser it runs (`ssh_browser_binary`): set when an
     * install picks one, cleared with null on removal, kept when left out.
     */
    binary?: string | null;
};

/**
 * Records where an SSH computer's browser stands and pushes the computer to
 * everyone who sees it (`server:computer-updated`), so its settings page
 * follows an install without polling.
 */
export default async function saveSshBrowserState({ computer_id, state, log = null, root_command = null, binary }: Params) {
    await BunSQLite.sql({
        sql: `UPDATE computers SET ssh_browser_state = ?, ssh_browser_log = ?, ssh_browser_root_command = ?, ssh_browser_checked_at = ? WHERE id = ? AND connection = 'ssh'`,
        values: [
            state,
            log ? log.slice(-AppData.SshBrowserLogChars) : null,
            state == "needs_root" ? root_command : null,
            Date.now(),
            Number(computer_id),
        ],
    });

    if (binary !== undefined) {
        await BunSQLite.sql({
            sql: `UPDATE computers SET ssh_browser_binary = ? WHERE id = ? AND connection = 'ssh'`,
            values: [binary, Number(computer_id)],
        });
    }

    await pushComputerUpdate({ computer_id }).catch(() => {});
}
