import { lazy, Suspense, useContext, useEffect, useRef, useState, type RefObject } from "react";
import { twMerge } from "tailwind-merge";
import Link from "@moduletrace/twui/layout/Link";
import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import { ExternalLink } from "lucide-react";
import type { ComputerConnection, ComputerViewMode } from "@/src/dict/computer-dict";
import readComputerViewMode from "@/src/functions/frontend/read-computer-view-mode";
import rememberComputerViewMode from "@/src/functions/frontend/remember-computer-view-mode";
import { AppContext } from "@/src/pages/__root";
import computerViewModesFor from "@/src/utils/computer-view-modes-for";
import canManageCrew from "@/src/utils/rbac/can-manage-crew";
import computerViewUrl from "@/src/utils/computer-view-url";
import pickComputerViewMode from "@/src/utils/pick-computer-view-mode";
import ComputerViewFrame from "./computer-view-frame";
import ComputerPhoneScreenButton from "./computer-phone-screen-button";
import ComputerViewModeButton from "./computer-view-mode-button";

/**
 * An SSH computer's terminal (xterm and its socket) and screen (noVNC)
 * load with the view, each only when shown.
 */
const SshTerminal = lazy(() => import("./ssh-terminal"));
const SshDesktop = lazy(() => import("./ssh-desktop"));

type Props = {
    computer_id: number;
    /**
     * An SSH server shows its browser's screen and its terminal through the
     * app's own sockets, with no frame or proxy.
     */
    connection?: ComputerConnection | "";
    /**
     * The computer's name, for the frame titles.
     */
    name: string;
    /**
     * The mode it opens in (a take-over names one); without it, the mode
     * the computer was last viewed in on this device.
     */
    default_mode?: ComputerViewMode;
    className?: string;
};

/**
 * A computer the user can work on: its screen (Chrome as it is), and its
 * shell for crew managers (`computerViewModesFor`), served through the app
 * (`/computers/<id>/`). The mode tabs show once there's more than one
 * mode. Only the mode on show is loaded: switching closes the other (its
 * screen or shell connection goes with it, and an unwatched browser can
 * park). The mode on show is remembered per computer on this device and
 * opens next time.
 */
export default function ComputerView({ computer_id, connection, name, default_mode, className }: Props) {
    const { user_types } = useContext(AppContext);
    const modes = computerViewModesFor({
        can_manage_crew: canManageCrew({ user_types: user_types || [] }),
        connection,
    });
    const [mode, setMode] = useState<ComputerViewMode>(() =>
        pickComputerViewMode({ modes, requested: default_mode, remembered: readComputerViewMode({ computer_id }) }),
    );

    const frame_ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        rememberComputerViewMode({ computer_id, mode });
    }, [computer_id, mode]);

    const pick = ({ value }: { value: ComputerViewMode }) => setMode(value);

    return (
        <Stack className={twMerge("w-full min-h-0 gap-0! items-stretch", className)}>
            <Row className="w-full gap-1! flex-nowrap items-center px-3 py-2 border-0 border-b border-solid border-hairline">
                {modes.length > 1 ? (
                    <Row role="tablist" aria-label={`${name} modes`} className="gap-1! flex-nowrap">
                        {modes.map((item) => (
                            <ComputerViewModeButton
                                key={item.value}
                                title={item.title}
                                active={item.value == mode}
                                onPick={() => pick({ value: item.value })}
                            />
                        ))}
                    </Row>
                ) : (
                    <Span className="px-2 text-[13px] leading-[18px] font-bold text-ink">{modes[0]!.title}</Span>
                )}
                {connection != "ssh" && mode == "browser" ? (
                    <ComputerPhoneScreenButton computer_id={computer_id} name={name} frame_ref={frame_ref} />
                ) : null}
                {connection == "ssh" ? null : (
                    <Link
                        href={computerViewUrl({ computer_id, mode })}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Open in a new tab"
                        aria-label="Open in a new tab"
                        className="ml-auto p-2 text-ink-secondary hover:text-ink rounded-default hover:bg-sunken"
                    >
                        <ExternalLink size={16} aria-hidden />
                    </Link>
                )}
            </Row>
            <Stack componentRef={frame_ref as RefObject<HTMLDivElement>} className="relative grow min-h-0 gap-0! items-stretch bg-sunken">
                {connection == "ssh" ? (
                    <Suspense fallback={null}>
                        {mode == "browser" ? (
                            <SshDesktop key={mode} computer_id={computer_id} name={name} />
                        ) : (
                            <SshTerminal key={mode} computer_id={computer_id} name={name} />
                        )}
                    </Suspense>
                ) : (
                    <ComputerViewFrame key={mode} computer_id={computer_id} name={name} mode={mode} />
                )}
            </Stack>
        </Stack>
    );
}
