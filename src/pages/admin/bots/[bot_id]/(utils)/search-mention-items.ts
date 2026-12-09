import { AppData } from "@/src/data/app-data";
import type { BotMessageAttachment, BotWithLastMessage, WorkspaceWithActivity } from "@/src/types";
import attachmentNumberLabel from "@/src/utils/attachment-number-label";
import type { ComposerMentionKind } from "../(data)/composer-mention-kinds";

/**
 * One thing the mention menu offers. A media item is a file attached to
 * the message being written (`attachment`), offered under `@` beside the
 * bots; its `search` adds the kind and number the user would type beside
 * the file's name.
 */
export type ComposerMentionItem = {
    id: number;
    label: string;
    kind: ComposerMentionKind;
    bot?: BotWithLastMessage;
    workspace?: WorkspaceWithActivity;
    attachment?: BotMessageAttachment;
    /** The number label (`image 2 of 3`), when the files take one. */
    number_label?: string;
    /** What a query matches for this item (its label for bots/workspaces). */
    search?: string;
};

type Params = {
    kind: ComposerMentionKind;
    query: string;
    bots: BotWithLastMessage[];
    workspaces: WorkspaceWithActivity[];
    /**
     * The ready files attached to the message being written, in send
     * order; offered under `@` beside the bots.
     */
    attachments?: BotMessageAttachment[];
};

/**
 * The bots (and, under `@`, the files attached to this message) or the
 * workspaces whose name has what was typed, names starting with it first.
 * The cap is per kind: the files never push the bots out (nor the reverse).
 * With an empty query the files lead: they are what the user just picked.
 */
export default function searchMentionItems({ kind, query, bots, workspaces, attachments = [] }: Params): ComposerMentionItem[] {
    const items: ComposerMentionItem[] =
        kind == "workspace"
            ? workspaces
                  .filter((workspace) => workspace.id && workspace.name && !workspace.archived)
                  .map((workspace) => ({
                      id: Number(workspace.id),
                      label: String(workspace.name),
                      kind: "workspace" as const,
                      workspace,
                  }))
            : [
                  ...attachments
                      .filter((attachment) => attachment.id && attachment.name)
                      .map((attachment, index) => {
                          const number_label = attachmentNumberLabel({
                              items: attachments,
                              media_type: attachment.media_type,
                              index,
                          });

                          return {
                              id: Number(attachment.id),
                              label: String(attachment.name),
                              kind: "media" as const,
                              attachment,
                              number_label: number_label || undefined,
                              search: `${attachment.name} ${attachment.media_type} ${number_label || ""}`,
                          };
                      }),
                  ...bots
                      .filter((bot) => bot.id && bot.name)
                      .map((bot) => ({ id: Number(bot.id), label: String(bot.name), kind: "bot" as const, bot })),
              ];

    const q = query.trim().toLowerCase();

    const sorted = items
        .map((item, order) => ({
            item,
            order,
            at: (item.search || item.label).toLowerCase().indexOf(q),
        }))
        .filter(({ at }) => at >= 0)
        .sort(
            (a, b) =>
                Number(a.at != 0) - Number(b.at != 0) ||
                (q ? a.item.label.localeCompare(b.item.label) : a.order - b.order),
        );

    if (kind == "workspace") return sorted.slice(0, AppData.ComposerMentionMaxItems).map(({ item }) => item);

    const files = sorted.filter(({ item }) => item.kind == "media");
    const bots_found = sorted.filter(({ item }) => item.kind == "bot");
    const cap = AppData.ComposerMentionMaxItems;

    return [...files.slice(0, cap), ...bots_found.slice(0, cap)].map(({ item }) => item);
}
