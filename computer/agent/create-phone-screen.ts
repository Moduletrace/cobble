import { AgentConfig } from "./config";
import log from "./log";
import openCdpConnection from "./open-cdp-connection";
import setScreenSize from "./set-screen-size";
import sizeBrowserWindows, { type WindowBounds } from "./size-browser-windows";

type Size = { width: number; height: number };

type Params = {
    /**
     * How long the screen stays phone sized with nobody watching: a view
     * that reconnects keeps it.
     */
    unwatched_ms?: number;
    /**
     * Sizes the screen and every window (`applySize`).
     */
    apply?: (params: ApplyParams) => Promise<Map<number, WindowBounds>>;
};

type ApplyParams = {
    size: Size;
    /**
     * What windows go back to; without it (or for a window it doesn't
     * know) they fill the screen.
     */
    windows?: Map<number, WindowBounds>;
};

export type PhoneScreen = {
    /**
     * Makes the screen this size. False while a browser tool call runs.
     */
    fit: (size: Size) => Promise<boolean>;
    /**
     * Back to the computer's own size; nothing when it has it.
     */
    restore: () => Promise<void>;
    /**
     * A browser tool call: the screen is back to its own size once this
     * resolves, and stays so until `done` runs.
     */
    hold: () => Promise<{ done: () => void }>;
    /**
     * A screen view opened. Returns what to call when it closes.
     */
    watch: () => { done: () => void };
    fitted: () => boolean;
};

/**
 * Lends the screen to a phone: narrow and tall, Chrome's windows filling
 * it, so sites lay out for a phone while someone looks at them there. The
 * screen is everyone's, so it never outlasts its viewer and bots never
 * meet it: it goes back when the last view closes and before any browser
 * tool call goes through. One change at a time.
 */
export default function createPhoneScreen({ unwatched_ms = 10_000, apply = applySize }: Params = {}): PhoneScreen {
    let windows: Map<number, WindowBounds> | undefined;
    let viewers = 0;
    let holds = 0;
    let timer: NodeJS.Timeout | undefined;
    let queue: Promise<unknown> = Promise.resolve();

    const run = <T>(task: () => Promise<T>) => {
        const next = queue.then(task);

        queue = next.catch(() => undefined);

        return next;
    };

    const restore = () =>
        run(async () => {
            if (!windows) return;

            const before = windows;

            clearTimeout(timer);

            try {
                await apply({ size: AgentConfig.Screen, windows: before });
                windows = undefined;
            } catch (error: any) {
                log({ name: "screen", message: `couldn't go back to its own size: ${error?.message || error}` });
            }
        });

    const leaveSoon = () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
            if (!viewers) restore();
        }, unwatched_ms);
        timer.unref?.();
    };

    return {
        fit: (size) =>
            run(async () => {
                if (holds) return false;

                const first = !windows;

                // Set before anything changes, so a fit that fails halfway
                // is still undone.
                windows ??= new Map();

                const before = await apply({ size });

                if (first) windows = before;
                if (!viewers) leaveSoon();

                return true;
            }),
        restore,
        hold: async () => {
            let released = false;

            holds++;
            await restore();

            return {
                done: () => {
                    if (released) return;
                    released = true;
                    holds--;
                },
            };
        },
        watch: () => {
            let released = false;

            viewers++;

            return {
                done: () => {
                    if (released) return;
                    released = true;
                    viewers--;
                    if (!viewers && windows) leaveSoon();
                },
            };
        },
        fitted: () => Boolean(windows),
    };
}

/**
 * The screen first, then Chrome's windows in its own scaled units. A
 * browser that doesn't answer leaves the screen sized: it fills it when it
 * starts again.
 */
async function applySize({ size, windows }: ApplyParams) {
    await setScreenSize(size);

    const full = {
        left: 0,
        top: 0,
        width: Math.floor(size.width / AgentConfig.Scale),
        height: Math.floor(size.height / AgentConfig.Scale),
    };

    try {
        const cdp = await openCdpConnection({ port: AgentConfig.CdpPort, timeout_ms: 5000 });

        try {
            return await sizeBrowserWindows({ cdp, boundsFor: ({ window_id }) => windows?.get(window_id) || full });
        } finally {
            cdp.close();
        }
    } catch (error: any) {
        log({ name: "screen", message: `couldn't size the browser: ${error?.message || error}` });

        return new Map<number, WindowBounds>();
    }
}
