import { useContext } from "react";
import Span from "@moduletrace/twui/layout/Span";
import { AppContext } from "@/src/pages/__root";
import crewAttention from "@/src/utils/crew-attention";
import { CrewBotsContext } from "../(data)/crew-bots-context";
import { CrewWorkspacesContext } from "../(data)/crew-workspaces-context";
import CrewAttentionGroup from "./crew-attention-group";

/**
 * The coordinator panel's Crew tab: the workers its status line counts,
 * the ones that need the user first, each linking to the chat it needs
 * them in (a workspace's or its own). Read from the live crew the page
 * keeps, so it follows every face push without a read of its own.
 */
export default function CrewAttentionTab() {
    const { pageProps } = useContext(AppContext);
    const bots = useContext(CrewBotsContext);
    const workspaces = useContext(CrewWorkspacesContext);
    const { needs_you, working } = crewAttention({ bots });
    const pathname = pageProps?.url?.pathname;

    if (!needs_you.length && !working.length) {
        return (
            <Span className="text-[13px] leading-[18px] text-ink-secondary">
                Nothing needs you, and no bot is working.
            </Span>
        );
    }

    return (
        <>
            <Span className="text-[13px] leading-[18px] text-ink-secondary">
                The bots that need you or are working, each opening the chat it's in.
            </Span>
            <CrewAttentionGroup title="Needs you" entries={needs_you} workspaces={workspaces} pathname={pathname} />
            <CrewAttentionGroup title="Working" entries={working} workspaces={workspaces} pathname={pathname} />
        </>
    );
}
