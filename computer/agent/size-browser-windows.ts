import type { CdpConnection } from "./open-cdp-connection";

export type WindowBounds = { left: number; top: number; width: number; height: number };

type Params = {
    cdp: CdpConnection;
    /**
     * What a window becomes, given its id.
     */
    boundsFor: (params: { window_id: number }) => WindowBounds;
};

/**
 * Sizes every browser window (nothing else would: the screen has no window
 * manager) and returns what each one was. A window that closes meanwhile
 * is passed over.
 */
export default async function sizeBrowserWindows({ cdp, boundsFor }: Params) {
    const { targetInfos } = (await cdp.send({ method: "Target.getTargets" })) as {
        targetInfos: { targetId: string; type: string }[];
    };
    const before = new Map<number, WindowBounds>();

    for (const { targetId, type } of targetInfos) {
        if (type != "page") continue;

        try {
            const { windowId, bounds } = await cdp.send({ method: "Browser.getWindowForTarget", params: { targetId } });

            if (before.has(windowId)) continue;

            const { left, top, width, height, windowState } = bounds;

            before.set(windowId, { left, top, width, height });

            // Chrome sizes only a window that is neither full screen nor
            // maximised.
            if (windowState && windowState != "normal") {
                await cdp.send({ method: "Browser.setWindowBounds", params: { windowId, bounds: { windowState: "normal" } } });
            }

            await cdp.send({
                method: "Browser.setWindowBounds",
                params: { windowId, bounds: boundsFor({ window_id: windowId }) },
            });
        } catch {}
    }

    return before;
}
