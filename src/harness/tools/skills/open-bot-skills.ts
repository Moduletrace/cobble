import { z } from "zod";
import { SkillsNote } from "@/src/data/harness-prompts";
import { LoadSkillToolName } from "@/src/dict/skill-dict";
import type { SkillRecord } from "@/src/types";
import type { HarnessTool } from "../../types";
import extensionAddedDate from "@/src/utils/extension-added-date";

type Params = {
    /**
     * The skills the run reaches (`grabBotExtensions`).
     */
    skills: SkillRecord[];
    /**
     * How much of a runbook `load_skill` hands back at once
     * (`grabSkillBodyShownChars`).
     */
    shown_chars: number;
    /**
     * Names the run's built-in tools already use: they win.
     */
    taken?: string[];
};

export type OpenBotSkills = {
    tools: HarnessTool[];
    /**
     * For the system prompt: one line per skill, and that the body is read
     * with `load_skill`. Empty when the run has none.
     */
    note: string;
};

/**
 * The skills a run has, as one `load_skill` tool plus the lines that say
 * which ones exist. A skill's body costs nothing until the bot asks for it,
 * so a run that never needs a long runbook never pays for it.
 */
export default function openBotSkills({ skills, shown_chars, taken = [] }: Params): OpenBotSkills {
    /**
     * Newest first, each with the day it reached the bot: asked to try "the
     * new skills", a bot handed an undated list oldest first loaded the old
     * ones twice.
     */
    const enabled = skills
        .filter((skill) => skill.enabled)
        .sort((a, b) => (b.added_at ?? 0) - (a.added_at ?? 0) || b.id - a.id);

    if (!enabled.length || taken.includes(LoadSkillToolName)) return { tools: [], note: "" };

    const by_slug = new Map(enabled.map((skill) => [skill.slug, skill]));
    const slugs = enabled.map((skill) => skill.slug);

    const list = enabled
        .map((skill) => {
            const added = skill.added_at ? ` (added ${extensionAddedDate({ at: skill.added_at })})` : "";

            return `- ${skill.slug}${added}: ${skill.description}`;
        })
        .join("\n");

    const tool: HarnessTool<{ slug: string }> = {
        name: LoadSkillToolName,
        description: `Reads one of your skills in full. Pass its slug. The skills you have, newest first, and when each applies:\n${list}`,
        schema: z.object({ slug: z.string().trim().min(1, "Pass the skill's slug") }),
        run: async ({ args }) => {
            const skill = by_slug.get(args.slug);

            if (!skill) {
                throw new Error(
                    `You have no skill called "${args.slug}". Load one of: ${slugs.join(", ")}.`,
                );
            }

            const body = skill.body || "";

            if (!body) return `The skill ${skill.name} (${skill.slug}) is empty.`;

            if (body.length <= shown_chars) return body;

            return `${body.slice(0, shown_chars)}\n\n[Cut at ${shown_chars} characters. The skill continues: ask the user to split it if you need the rest.]`;
        },
    };

    return { tools: [tool], note: SkillsNote };
}
