import { describe, expect, test } from "bun:test";
import { renderToString } from "react-dom/server";
import type { BotActiveChat, BotWithLastMessage } from "@/src/types";
import BotActiveChats from "./bot-active-chats";

const bot = { id: 4, name: "Shelf", kind: "worker", face: "working", color: "#cc5500" } as BotWithLastMessage;

const chats: BotActiveChat[] = [
    {
        session_id: 12,
        workspace_id: 5,
        workspace_name: "Moduletrace LTD",
        workspace_image_media_id: null,
        title: "Site audit",
        thread_kind: null,
        job_id: 40,
        job_kind: "task",
        job_title: "Audit the site",
        job_status: "processing",
        step: "Reading the pages",
        href: "/admin/workspaces/5/bots/4",
    },
    {
        session_id: 9,
        workspace_id: null,
        workspace_name: null,
        workspace_image_media_id: null,
        title: "Weekly report",
        thread_kind: "routine",
        job_id: 41,
        job_kind: "task",
        job_title: "Weekly report",
        job_status: "pending",
        step: null,
        href: "/admin/bots/4?session_id=9",
    },
];

describe("BotActiveChats", () => {
    test("renders nothing when the bot works nowhere else", () => {
        expect(renderToString(<BotActiveChats bot={bot} chats={[]} />)).toBe("");
    });

    test("links each other conversation with its place, thread and what it is on", () => {
        const html = renderToString(<BotActiveChats bot={bot} chats={chats} />);

        expect(html).toContain("Shelf is also working in");
        expect(html).toContain(`href="/admin/workspaces/5/bots/4"`);
        expect(html).toContain("Moduletrace LTD");
        expect(html).toContain("Site audit · Reading the pages");
        expect(html).toContain(`href="/admin/bots/4?session_id=9"`);
        expect(html).toContain("Its own chat");
        expect(html).toContain("Routine: Weekly report");
        expect(html).toContain("Queued");
    });
});
