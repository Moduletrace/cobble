import useLiveBots from "@/src/hooks/use-live-bots";
import type { BotWithLastMessage } from "@/src/types";
import CrewAttentionList from "./crew-attention-list";

type Props = {
    /**
     * The whole crew as last read (`useWholeCrew`).
     */
    bots: BotWithLastMessage[];
};

/**
 * The Crew tab over a crew this page didn't load, kept current from the
 * face pushes like the rail's (`useLiveBots` for the bots' own chats).
 */
export default function LiveCrewAttentionList({ bots }: Props) {
    const live = useLiveBots({ bots, workspace_id: null });

    return <CrewAttentionList bots={live} />;
}
