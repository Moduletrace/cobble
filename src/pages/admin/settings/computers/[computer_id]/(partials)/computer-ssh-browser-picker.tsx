import Radios from "@moduletrace/twui/form/Radios";
import Button from "@moduletrace/twui/layout/Button";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import type { SshBrowserFound } from "@/src/utils/parse-ssh-browser-probe";

type Props = {
    browsers: SshBrowserFound[];
    /**
     * The path picked, and the one the server runs now (marked so).
     */
    picked: string;
    current?: string | null;
    busy: boolean;
    onPick: (path: string) => void;
    onSetUp: () => void;
};

/**
 * The browsers a probe found on an SSH server, one to pick, and the button
 * that sets the browser up with it.
 */
export default function ComputerSshBrowserPicker({ browsers, picked, current, busy, onPick, onSetUp }: Props) {
    return (
        <Stack className="w-full gap-2! items-start">
            <Span className="text-sm leading-5 text-ink">Pick the browser to run:</Span>
            <Radios
                name="ssh-browser-binary"
                wrap
                values={browsers.map((browser) => ({
                    value: browser.path,
                    default: browser.path == picked,
                    title: `${browser.version || browser.path}${browser.version ? ` (${browser.path})` : ""}${browser.path == current ? ", running now" : ""}`,
                }))}
                wrapperProps={{ className: "w-full flex-col items-start gap-2!" }}
                labelProps={{ className: "text-[13px] leading-5 text-ink break-words cursor-pointer" }}
                changeHandler={(value) => onPick(String(value))}
            />
            <Button
                title="Set the browser up with the one picked"
                type="button"
                size="small"
                loading={busy}
                disabled={busy || !picked}
                onClick={onSetUp}
            >
                {picked && picked == current ? "Set it up again" : "Use this browser"}
            </Button>
        </Stack>
    );
}
