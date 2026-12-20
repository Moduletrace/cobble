import type { CdpConnection } from "./open-cdp-connection";

type TargetInfo = { targetId: string; type: string; url: string; title: string };

export type UnresponsiveTab = {
    url: string;
    title: string;
};

/**
 * The tabs that don't answer a trivial script. Chrome keeps a crashed tab
 * listed as a target and never says it crashed (only a one-time event, which
 * the agent doesn't keep), and Playwright MCP shows one as `[crashed]` only
 * if it had attached before: a tab that crashed while the bridge was down is
 * missing from its list. A tab stuck in a loop answers the same way, so this
 * says "not responding", never "crashed".
 */
export default async function findUnresponsiveTabs({ cdp }: { cdp: CdpConnection }): Promise<UnresponsiveTab[]> {
    const { targetInfos } = (await cdp.send({ method: "Target.getTargets" })) as { targetInfos: TargetInfo[] };
    const pages = targetInfos.filter((target) => target.type == "page");
    const answers = await Promise.all(pages.map((target) => answersScript({ cdp, target_id: target.targetId })));

    return pages.flatMap((target, index) => (answers[index] ? [] : [{ url: target.url, title: target.title }]));
}

async function answersScript({ cdp, target_id }: { cdp: CdpConnection; target_id: string }) {
    let session_id: string | undefined;

    try {
        ({ sessionId: session_id } = await cdp.send({
            method: "Target.attachToTarget",
            params: { targetId: target_id, flatten: true },
        }));

        await cdp.send({ method: "Runtime.evaluate", params: { expression: "1" }, session_id });

        return true;
    } catch {
        return false;
    } finally {
        if (session_id) await cdp.send({ method: "Target.detachFromTarget", params: { sessionId: session_id } }).catch(() => {});
    }
}
