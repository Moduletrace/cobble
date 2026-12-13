import { useState } from "react";
import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import SettingsRowAction from "./settings-row-action";

type Props = {
    /**
     * What to do with the command, and where.
     */
    intro: string;
    command: string;
};

/**
 * A command the user runs by hand somewhere Cobble can't (a host machine,
 * a server as root), word for word with a Copy button.
 */
export default function SettingsCommandNote({ intro, command }: Props) {
    const [copied, setCopied] = useState(false);

    const copy = async () => {
        await navigator.clipboard.writeText(command).catch(() => {});
        setCopied(true);
    };

    return (
        <Stack className="w-full gap-1! items-stretch rounded-default-sm border border-solid border-hairline bg-sunken px-2 py-1.5">
            <Span className="text-[12px] leading-4 text-ink-secondary">{intro}</Span>
            <Row className="w-full gap-2! flex-nowrap items-start">
                <Span className="grow min-w-0 font-mono text-[12px] leading-4 text-ink select-all break-all">
                    {command}
                </Span>
                <SettingsRowAction title="Copy the command" label={copied ? "Copied" : "Copy"} onClick={copy} />
            </Row>
        </Stack>
    );
}
