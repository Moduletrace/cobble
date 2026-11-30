import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import type { BotWithLastMessage, WorkspaceWithActivity } from "@/src/types";
import type { CrewAttentionEntry } from "@/src/utils/crew-attention";
import CrewAttentionRow from "./crew-attention-row";

type Props = {
    title: string;
    entries: CrewAttentionEntry<BotWithLastMessage>[];
    workspaces: WorkspaceWithActivity[];
    /**
     * The page's own path, so the chat on screen is marked.
     */
    pathname?: string;
};

/**
 * One list of the Crew tab (needs you, or working), with its count.
 * Nothing when it's empty.
 */
export default function CrewAttentionGroup({ title, entries, workspaces, pathname }: Props) {
    if (!entries.length) return null;

    return (
        <Stack className="w-full gap-1! items-stretch">
            <Span className="text-[13px] leading-[18px] font-bold text-ink">
                {`${title} (${entries.length})`}
            </Span>
            <Stack className="w-full gap-0.5! items-stretch">
                {entries.map((entry) => (
                    <CrewAttentionRow
                        key={entry.bot.id}
                        bot={entry.bot}
                        href={entry.href}
                        current={pathname == entry.href}
                        workspace_name={
                            entry.workspace_id
                                ? workspaces.find((w) => w.id == entry.workspace_id)?.name || "a workspace"
                                : null
                        }
                    />
                ))}
            </Stack>
        </Stack>
    );
}
