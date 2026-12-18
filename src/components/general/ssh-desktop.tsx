import { useEffect, useRef, useState } from "react";
import { twMerge } from "tailwind-merge";
import * as rfb_module from "@novnc/novnc/lib/rfb";
import Button from "@moduletrace/twui/layout/Button";
import P from "@moduletrace/twui/layout/P";
import Stack from "@moduletrace/twui/layout/Stack";
import postAdminApi from "@/src/layouts/bots/(functions)/post-admin-api";

type Props = {
    computer_id: number;
    /**
     * The computer's name, for the screen's label.
     */
    name: string;
    className?: string;
};

type Phase = "starting" | "connecting" | "connected" | "closed";

type RFBClass = typeof import("@novnc/novnc/lib/rfb").default;

/**
 * noVNC's client class. Its `lib` is CommonJS marked `__esModule`, and the
 * app is `"type": "module"`, so the bundler gives the default import Node's
 * meaning: the whole `exports` object, the class one level down. Either
 * shape is read, so a change of interop can't break the view.
 */
const RFB: RFBClass = (rfb_module as any).default?.default ?? (rfb_module as any).default;

const XK_Control_L = 0xffe3;
const XK_v = 0x0076;

/**
 * An SSH computer's browser, live: the server's virtual screen drawn by
 * noVNC, scaled to the frame, over the app's socket to it
 * (`/computers/<id>/ssh-desktop`). It first asks the app to start the
 * screen and browser where they aren't running (`open-ssh-desktop`), and
 * says why when it can't. Ctrl/Cmd+V pastes the user's clipboard into the
 * browser and text copied there lands on theirs, as on a Docker computer's
 * screen. Closing it leaves the browser running for the bots.
 */
export default function SshDesktop({ computer_id, name, className }: Props) {
    const host = useRef<HTMLDivElement>(null);
    const [phase, setPhase] = useState<Phase>("starting");
    const [error, setError] = useState("");
    const retries = useRef(0);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        const element = host.current;
        let rfb: InstanceType<RFBClass> | null = null;
        let cancelled = false;
        let ctrl_held = false;
        let swallowing_v = false;

        if (!element) return;

        const started = performance.now();
        let retry: ReturnType<typeof setTimeout> | undefined;
        let stable: ReturnType<typeof setTimeout> | undefined;
        let handshake: ReturnType<typeof setTimeout> | undefined;
        let restoreCanvas: (() => void) | undefined;
        const reconnect = () => {
            if (cancelled || retries.current >= 3) return;
            retry = setTimeout(() => setAttempt(n => n + 1), 1000 * 2 ** retries.current++);
        };
        setPhase("starting");
        setError("");

        const paste = async () => {
            const text = await navigator.clipboard?.readText().catch(() => "");

            if (!rfb) return;

            if (text) rfb.clipboardPasteFrom(text);

            // The browser there pastes on Ctrl+V (a Mac's Cmd is sent as
            // Ctrl); Ctrl stays down if the user still holds it.
            rfb.sendKey(XK_Control_L, "ControlLeft", true);
            rfb.sendKey(XK_v, "KeyV", true);
            rfb.sendKey(XK_v, "KeyV", false);
            if (!ctrl_held) rfb.sendKey(XK_Control_L, "ControlLeft", false);
        };

        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key == "Control") ctrl_held = true;
            if (!rfb || event.code != "KeyV" || event.altKey || event.shiftKey) return;
            if (!(event.ctrlKey || event.metaKey)) return;

            event.preventDefault();
            event.stopImmediatePropagation();
            swallowing_v = true;
            void paste();
        };

        const onKeyUp = (event: KeyboardEvent) => {
            if (event.key == "Control") ctrl_held = false;
            if (!swallowing_v || event.code != "KeyV") return;

            event.preventDefault();
            event.stopImmediatePropagation();
            swallowing_v = false;
        };

        element.addEventListener("keydown", onKeyDown, true);
        element.addEventListener("keyup", onKeyUp, true);

        void (async () => {
            const res = await postAdminApi({ path: "computers/open-ssh-desktop", body: { computer_id } }).catch(() => null);

            if (cancelled) return;

            if (!res?.success) {
                setPhase("closed");
                if (!res) reconnect();
                setError(res?.msg || "Couldn't start the server's browser.");
                return;
            }

            setPhase("connecting");

            const protocol = location.protocol == "https:" ? "wss:" : "ws:";

            rfb = new RFB(element, `${protocol}//${location.host}/computers/${computer_id}/ssh-desktop`, { shared: true });
            rfb.qualityLevel = 5;
            rfb.compressionLevel = 5;
            handshake = setTimeout(() => rfb?.disconnect(), 20000);
            // noVNC copies each completed update to its visible canvas.
            const canvas = element.querySelector("canvas")?.getContext("2d");
            if (canvas) {
                const draw = canvas.drawImage;
                restoreCanvas = () => { canvas.drawImage = draw; };
                canvas.drawImage = (...args: unknown[]) => {
                    Reflect.apply(draw, canvas, args);
                    restoreCanvas?.();
                    performance.measure("SSH browser first frame", { start: started });
                };
            }
            rfb.scaleViewport = true;
            rfb.resizeSession = false;
            rfb.focusOnClick = true;

            rfb.addEventListener("connect", () => {
                if (cancelled) return;
                clearTimeout(handshake);
                stable = setTimeout(() => { retries.current = 0; }, 30000);
                setPhase("connected");
                rfb?.focus();
            });
            rfb.addEventListener("disconnect", (event) => {
                if (cancelled) return;
                clearTimeout(stable);
                clearTimeout(handshake);
                reconnect();
                rfb = null;
                setPhase("closed");
                setError((prev) =>
                    prev ||
                    ((event as CustomEvent<{ clean?: boolean }>).detail?.clean
                        ? "The screen closed."
                        : "The connection to the screen dropped."),
                );
            });
            rfb.addEventListener("clipboard", (event) => {
                const text = (event as CustomEvent<{ text?: string }>).detail?.text;

                if (text) navigator.clipboard?.writeText(text).catch(() => {});
            });
        })();

        return () => {
            cancelled = true;
            clearTimeout(stable);
            clearTimeout(handshake);
            clearTimeout(retry);
            restoreCanvas?.();
            element.removeEventListener("keydown", onKeyDown, true);
            element.removeEventListener("keyup", onKeyUp, true);
            rfb?.disconnect();
            rfb = null;
        };
    }, [computer_id, attempt]);

    return (
        <Stack className={twMerge("relative h-full min-h-0 w-full gap-0!", className)}>
            {/* noVNC draws its canvas into a plain node of its own; it is not layout. */}
            <div ref={host} className="h-full w-full" aria-label={`${name} browser`} />
            {phase == "starting" || phase == "connecting" ? (
                <Stack className="absolute inset-0 items-center justify-center gap-1!">
                    <P className="text-small text-ink-secondary">
                        {phase == "starting" ? "Starting the browser…" : "Connecting to the screen…"}
                    </P>
                </Stack>
            ) : null}
            {phase == "closed" ? (
                <Stack className="absolute inset-0 items-center justify-center gap-3! px-6 bg-sunken">
                    <P className="max-w-md text-center text-small text-ink-secondary">{error}</P>
                    <Button
                        title={`Connect to ${name} again`}
                        type="button"
                        size="small"
                        variant="outlined"
                        color="gray"
                        onClick={() => { retries.current = 0; setAttempt((prev) => prev + 1); }}
                    >
                        Try again
                    </Button>
                </Stack>
            ) : null}
        </Stack>
    );
}
