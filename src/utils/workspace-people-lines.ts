import type { WorkspacePerson } from "@/src/types";
import parseUserTypes from "./parse-user-types";
import personName from "./person-name";

type Params = {
    people: WorkspacePerson[];
};

/**
 * Who works in a workspace, one line each for a bot: user id, name, email,
 * whether they're the super admin or an admin, their role there, and for a
 * member limited to some bots there, which (`[bot:ID]`).
 */
export default function workspacePeopleLines({ people }: Params) {
    return people
        .map((person) => {
            const types = parseUserTypes({ user_types: person.user_types });
            const kind = types.includes("super_admin") ? "super admin" : types.includes("admin") ? "admin" : "member";
            const name = personName(person);
            const email = person.email && person.email != name ? ` <${person.email}>` : "";
            const role = person.role?.trim().replace(/\s*\n\s*/g, " / ");

            const bot_ids = String(person.bot_ids || "").split(",").filter(Boolean);
            const bots =
                kind == "member" && Number(person.bots_limited) == 1
                    ? `. Chats here only with: ${bot_ids.map((id) => `[bot:${id}]`).join(", ") || "no bot"}`
                    : "";

            return `- user ${person.id}: ${name}${email} (${kind}). Role here: ${role || "none set"}${bots}`;
        })
        .join("\n");
}
