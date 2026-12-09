/**
 * The bots (`[bot:ID]`), workspaces (`[workspace:ID]`) and attached files
 * (`[media:ID]`, a file sent with the message) some messages name, each id
 * once. Refs that are markdown links (`[bot:3](...)`) don't count.
 */
export default function messageRefIds({ texts }: { texts: string[] }) {
    const bot_ids = new Set<number>();
    const workspace_ids = new Set<number>();
    const media_ids = new Set<number>();

    for (const text of texts) {
        for (const [, kind, id] of text.matchAll(/\[(bot|workspace|media):(\d+)\](?!\()/g)) {
            (kind == "bot" ? bot_ids : kind == "workspace" ? workspace_ids : media_ids).add(Number(id));
        }
    }

    return { bot_ids: [...bot_ids], workspace_ids: [...workspace_ids], media_ids: [...media_ids] };
}
