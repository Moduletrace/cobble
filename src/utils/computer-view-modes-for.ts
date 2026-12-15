import {
    ComputerViewModes,
    SshBrowserViewMode,
    SshTerminalViewMode,
    type ComputerConnection,
} from "@/src/dict/computer-dict";

type Params = {
    /**
     * `canManageCrew`: crew managers get the `crew_only` modes too.
     */
    can_manage_crew: boolean;
    /**
     * An SSH computer has its browser (`SshDesktop`) and its terminal.
     */
    connection?: ComputerConnection | "";
};

/**
 * The ways this user may open a computer (`ComputerViewModes`), Browser
 * first; an SSH server has its browser's screen and its terminal, the
 * terminal for crew managers only, as a Docker computer's shell is.
 */
export default function computerViewModesFor({ can_manage_crew, connection }: Params) {
    const modes = connection == "ssh" ? [SshBrowserViewMode, SshTerminalViewMode] : ComputerViewModes;

    return modes.filter((mode) => can_manage_crew || !mode.crew_only);
}
