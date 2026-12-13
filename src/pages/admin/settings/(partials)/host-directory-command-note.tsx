import SettingsCommandNote from "./settings-command-note";

type Props = {
    command: string;
};

/**
 * The command that gives the bots' accounts access to a folder on the host
 * machine by hand. Cobble gives it to them itself when the folder is linked,
 * so this is only shown once that failed, for a host whose folder refuses
 * the entries or a machine Cobble can't reach.
 */
export default function HostDirectoryCommandNote({ command }: Props) {
    return (
        <SettingsCommandNote
            intro="Cobble couldn't give the bots access to this folder. On the host machine, run this as the folder's owner, then check again:"
            command={command}
        />
    );
}
