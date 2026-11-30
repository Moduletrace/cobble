import { useContext } from "react";
import Loading from "@moduletrace/twui/elements/Loading";
import { CrewBotsContext } from "../(data)/crew-bots-context";
import useWholeCrew from "../(hooks)/use-whole-crew";
import CrewAttentionList from "./crew-attention-list";
import LiveCrewAttentionList from "./live-crew-attention-list";

type Props = {
    /**
     * The workspace the coordinator's conversation is in, if any.
     */
    workspace_id?: number | null;
};

/**
 * The coordinator panel's Crew tab: the workers its status line counts,
 * the ones that need the user first, each linking to the chat it needs
 * them in (a workspace's or its own). In its own chat the page's live
 * crew is the whole crew; in a workspace the page holds only that
 * workspace's bots, so the tab reads the whole crew itself
 * (`useWholeCrew`), or a bot needing the user elsewhere went unlisted.
 */
export default function CrewAttentionTab({ workspace_id }: Props) {
    const page_bots = useContext(CrewBotsContext);
    const { crew, version } = useWholeCrew({ enabled: Boolean(workspace_id) });

    if (!workspace_id) return <CrewAttentionList bots={page_bots} />;

    if (!crew) return <Loading />;

    return <LiveCrewAttentionList key={version} bots={crew} />;
}
