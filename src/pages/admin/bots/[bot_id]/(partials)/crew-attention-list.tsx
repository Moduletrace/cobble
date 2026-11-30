import { useContext } from "react";
import Span from "@moduletrace/twui/layout/Span";
import { AppContext } from "@/src/pages/__root";
import type { BotWithLastMessage } from "@/src/types";
import crewAttention from "@/src/utils/crew-attention";
import { CrewWorkspacesContext } from "../(data)/crew-workspaces-context";
import CrewAttentionGroup from "./crew-attention-group";

type Props = {
    bots: BotWithLastMessage[];
};

/**
 * The Crew tab's lists over a crew: the bots that need the user first,
 * then the ones working, or a line saying there are none.
 */
export default function CrewAttentionList({ bots }: Props) {
    const { pageProps } = useContext(AppContext);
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
