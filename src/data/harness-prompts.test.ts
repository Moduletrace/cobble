import { describe, expect, test } from "bun:test";
import {
    botFilesNote,
    chatReplyNote,
    ComputerFilesNote,
    contextTrimmedNote,
    coordinatorReplyNote,
    AskGateNote,
    AskGateRequest,
    crewRequestsNote,
    openRunsNote,
    QuestionsNote,
    RequestScopeNote,
    TaskIncomingNote,
    TaskPlanPrompt,
    TaskRedraftNote,
    TaskRunNote,
    TaskWrapUpIncomingNote,
    TasksNote,
    OpenTasksNote,
    PlanModeNote,
    wrapUpWorktreeNote,
    PlansNote,
    PlanStepNote,
    PlanWaitingNote,
    PlanActiveNote,
    PlanPausedNote,
    RetryFailureNote,
    GraphicsNote,
} from "./harness-prompts";
import computerRunDirs from "@/src/utils/computer-work-dirs";

/**
 * Every note a bot reads names it by its own id, so a bot copying an
 * example never points at another bot's folder, conversation or task.
 */
const bot_ids = [1, 5, 42] as const;

/**
 * The bot ids a note's own-folder examples point at, in order.
 */
function folderOwners(note: string) {
    return [...note.matchAll(/\[folder:bot:(\d+):/g)].map((match) => match[1]);
}

describe("harness prompts", () => {
    for (const bot_id of bot_ids) {
        test(`chat reply note names bot ${bot_id}'s own folder`, () => {
            const owners = folderOwners(chatReplyNote({ bot_id }));

            expect(owners).toEqual([String(bot_id)]);
        });

        test(`files note names bot ${bot_id}'s own folder`, () => {
            const owners = folderOwners(botFilesNote({ bot_id }));

            expect(owners).toEqual([String(bot_id)]);
        });

        test(`coordinator note names itself as bot ${bot_id}`, () => {
            const note = coordinatorReplyNote({ bot_id });

            expect(note).toContain(`[bot:${bot_id}]`);
            expect(note).not.toContain("[bot:3]");
        });
    }

    test("a note that already names the running bot is unchanged by its id", () => {
        expect(botFilesNote({ bot_id: 5 })).toContain("[folder:bot:5:reports]");
    });

    test("the computer files note names the computer and the run's folders", () => {
        const note = ComputerFilesNote({
            computer_id: 8,
            dirs: computerRunDirs({ bot_id: 3, user_id: 7, workspace_id: 2 }),
        });

        expect(note).toContain("[folder:computer:8:home/cb-3/workspace/users/7/seo/coderank/raw]");
        expect(note).toContain("starts in /home/cb-3/workspace/users/7 (also ~ and $HOME)");
        expect(note).toContain("/home/cb-3/workspace/workspaces/2: shared");
        expect(note).toContain("only /home/cb-3/workspace and the browser's logins survive it (the rest of your account's home, /home/cb-3, doesn't)");
        expect(note).toContain("computer_browser_health");
        expect(note).toContain("browser_tabs");
        expect(note).toContain("9222 and 8931");
        expect(note).toContain("request_install");
        expect(note).not.toContain("sudo apt-get");
    });

    test("a reply's computer files note sends the browser check to a queued run", () => {
        const note = ComputerFilesNote({
            computer_id: 8,
            dirs: computerRunDirs({ bot_id: 3, user_id: 7, workspace_id: 2 }),
            has_computer_tools: false,
        });

        expect(note).not.toContain("computer_browser_health");
        expect(note).not.toContain("browser_tabs");
        expect(note).toContain('send_reply status "working"');
        expect(note).toContain("9222 and 8931");
    });

    test("the coordinator's computer files note keeps sudo", () => {
        const note = ComputerFilesNote({
            computer_id: 8,
            dirs: computerRunDirs({ bot_id: 1, bot_kind: "coordinator", user_id: 7 }),
        });

        expect(note).toContain("sudo apt-get");
        expect(note).toContain("/home/gem/workspace/bots/1/users/7");
        expect(note).toContain("only /home/gem/workspace and the browser's logins survive it. ");
        expect(note).not.toContain("request_install");
    });

    test("notes with nothing bot-specific carry no ref example", () => {
        expect(TasksNote).not.toContain("[folder:bot:");
        expect(TasksNote).not.toContain("[bot:");
    });

    test("a retry is told why the attempt before it failed", () => {
        const note = RetryFailureNote({ reason: "The answer didn't hold up against the app's record." });

        expect(note).toContain("The answer didn't hold up against the app's record.");
        expect(note).toContain("list_files");
        expect(note).toContain("correct the premise first");
    });

    test("a retry outside the few hundred characters that matter keeps the start of the failure", () => {
        const reason = `${"first".repeat(80)}${"last".repeat(10)}`;
        const note = RetryFailureNote({ reason });

        expect(note).toContain(`first${"first".repeat(78)}`);
        expect(note).not.toContain("lastlastlastlast");
    });

    test("a retry with no reason recorded still reads as a failure", () => {
        expect(RetryFailureNote({ reason: "" })).toContain("It ended without sending an answer.");
    });
});

describe("openRunsNote", () => {
    test("names each open run and whether it's queued or under way", () => {
        const note = openRunsNote({
            runs: [
                { id: 12, title: "Art directions", status: "processing" },
                { id: 13, title: null, status: "pending" },
            ],
        });

        expect(note).toContain(`Run #12 "Art directions": under way`);
        expect(note).toContain(`Run #13 "Task": queued`);
        expect(note).toContain("don't start another run");
        expect(note).not.toContain("\u2014");
    });

    test("is empty with no open runs", () => {
        expect(openRunsNote({ runs: [] })).toBe("");
    });
});

describe("RequestScopeNote", () => {
    test("no run renders unless the user told it to, and none offers to", () => {
        for (const can_ask of [true, false]) {
            expect(RequestScopeNote({ can_ask })).toContain("Never render anything on a computer unless the user explicitly told you to");
        }

        expect(RequestScopeNote({ can_ask: true })).toContain("Don't offer a render as an option");
        expect(RequestScopeNote({ can_ask: false })).toContain("say so in your report instead");
    });

    test("sends crew changes and handed-out work through one ask_user card", () => {
        const note = RequestScopeNote({ can_ask: true });

        expect(note).toContain("not permission to put them in a workspace, assign them computers or give them work");
        expect(note).toContain("a standing preference is not a standing instruction");
        expect(note).toContain("the same ask_user card");
        expect(note).toContain("delegating a task");
        expect(note).toContain("ask before it leaves: one ask_user card with every task they named");
        expect(note).toContain("don't offer it again in this conversation");
        expect(note).toContain("The way they named is part of the request");
        expect(note).toContain("ask before you start a different way");
        expect(note).toContain("Never deliver the same result by a way they didn't ask for");
        expect(note).toContain("A probe is work too");
        expect(note).toContain("a test of what the tools can reach is not the deliverable");
        expect(note).not.toContain("the brief is what you may do");
        expect(note).not.toContain("\u2014");
    });

    test("proposes instead of asking when nobody is watching", () => {
        const note = RequestScopeNote({ can_ask: false });

        expect(note).toContain("the brief is what you may do");
        expect(note).toContain("Say in your report what you would propose");
        expect(note).toContain("move it as to do and say in your report that it waits for the user to start it");
        expect(note).toContain("say in your report what was blocked and what you would propose");
        expect(note).not.toContain("ask before you start a different way");
        expect(note).not.toContain("ask_user");
        expect(note).not.toContain("\u2014");
    });
});

describe("QuestionsNote", () => {
    test("asks before working around the way the user named", () => {
        expect(QuestionsNote).toContain("before changing the approach the user named");
        expect(QuestionsNote).toContain("Ask before the substitute starts, never after");
        expect(QuestionsNote).not.toContain("\u2014");
    });
});

describe("task incoming notes", () => {
    test("leave separate requests to the chat and never offer send_message", () => {
        for (const note of [TaskIncomingNote, TaskRedraftNote, TaskWrapUpIncomingNote]) {
            expect(note).not.toContain("send_message");
            expect(note).not.toContain("\u2014");
        }

        expect(TaskIncomingNote).toContain("leave it to the chat");
        expect(TaskRedraftNote).toContain("leave it to the chat");
    });
});

describe("crewRequestsNote", () => {
    test("lists open and answered requests, and where an answer's files are", () => {
        const note = crewRequestsNote({
            requests: [
                { id: 5, title: "Cite sheet", status: "pending" },
                { id: 4, title: "Research files", status: "answered" },
            ],
        });

        expect(note).toContain(`ask #5 "Cite sheet": waiting on the coordinator`);
        expect(note).toContain(`ask #4 "Research files": answered`);
        expect(note).toContain("crew/ask-4/");
        expect(note).toContain("Don't ask for these again");
    });

    test("is empty with no requests", () => {
        expect(crewRequestsNote({ requests: [] })).toBe("");
    });
});

describe("contextTrimmedNote", () => {
    test("says how often output was cut, and what to do instead of re-reading", () => {
        const note = contextTrimmedNote({ trimmed: 6 });

        expect(note).toContain("6 times now");
        expect(note).toContain("put what you establish in a file of your own");
    });
});

describe("wrapUpWorktreeNote", () => {
    test("hands the run the tree's own answer, fenced, and forbids memory", () => {
        const summary = "== /home/gem/w/repo\n M src/server.ts\n src/server.ts | 4 +-";
        const note = wrapUpWorktreeNote({ summary });

        expect(note).toContain("```\n" + summary + "\n```");
        expect(note).toContain("M src/server.ts");
        expect(note).toContain("never describe a file from memory");
    });
});

describe("TaskRunNote", () => {
    const attended = TaskRunNote({ can_ask: true });
    const unattended = TaskRunNote({ can_ask: false });

    test("says a brief can be wrong about the tree, and that handing on finishes the task", () => {
        expect(attended).toContain("A brief can be wrong about the repository");
        expect(attended).toContain("the tree wins");
        expect(attended).toContain("start_task with separate for the rest");
    });

    test("gives the plan permission to hand work on", () => {
        expect(TaskPlanPrompt).toContain("hands the rest on with start_task is following the plan");
    });

    test("says the user's own words win over the brief, and the way they named is the way it is done", () => {
        expect(attended).toContain("the run opens with their own words");
        expect(attended).toContain("the brief after it is your summary of it");
        expect(attended).toContain("the way they named (a tool, app, service or path) is the way it is done");
        expect(attended).toContain("never reach the same result some other way without asking first");
        expect(attended).not.toContain("\u2014");
    });

    test("names ask_user only for a run the user watches", () => {
        expect(attended).toContain("ask_user");
        expect(attended).toContain("ask_user_to_take_over");
        expect(unattended).not.toContain("ask_user");
    });
});

describe("AskGateNote", () => {
    const askable = ["4: Tben INC Admin", "6: SEO Expert"];

    test("names the bot the asker suggested as a suggestion", () => {
        const note = AskGateNote({ requester: "Model Tester (14)", askable, in_workspace: false, suggested: "[bot:4] Tben INC Admin" });

        expect(note).toContain("It asked to send this to [bot:4] Tben INC Admin: that is its suggestion");
    });

    test("asks for a bot when the asker named none", () => {
        const note = AskGateNote({ requester: "Model Tester (14)", askable, in_workspace: false, suggested: null });

        expect(note).toContain("It named no bot: pick the one that should answer it.");
    });

    test("never tells the asker to ask the coordinator, which it cannot", () => {
        const note = AskGateNote({ requester: "Model Tester (14)", askable, in_workspace: false });

        expect(note).toContain("This request is the only way the asking bot reaches another bot");
        expect(note).not.toContain("ask the coordinator directly");
    });

    test("says there is no bot to ask when there is none", () => {
        const note = AskGateNote({ requester: "Model Tester (14)", askable: [], in_workspace: false });

        expect(note).toContain("With none, refuse it and say so.");
    });
});

describe("AskGateRequest", () => {
    test("carries the suggested bot and the brief", () => {
        const text = AskGateRequest({
            requester_id: 14,
            requester_name: "Model Tester",
            in_workspace: false,
            title: "Open tasks",
            request: "List your open tasks.",
            suggested: "[bot:4] Tben INC Admin",
        });

        expect(text).toContain("It asked to send this to: [bot:4] Tben INC Admin");
        expect(text).toContain("Title: Open tasks");
        expect(text).toContain("List your open tasks.");
    });
});

/**
 * A plan is the answer to a bot that answers a long request with one wall of
 * text: the notes hold it to one step per reply and a report of two or three
 * sentences, and the card behind them shows the rest.
 */
const plan = {
    id: 4,
    title: "Audit the pricing pages",
    goal: "Know which pages price badly",
    status: "active" as const,
    steps: [
        { text: "Collect the pages", state: "done" as const, note: "14 pages" },
        { text: "Score them", state: "pending" as const, note: "" },
        { text: "Write it up", state: "pending" as const, note: "" },
    ],
    current_step: 1,
};

describe("plan notes", () => {
    test("waits for the user's approval, and says a plan that is open stays open", () => {
        expect(PlanWaitingNote({ plan: { ...plan, status: "planned", current_step: 1 } })).toContain(
            "Plan #4 \"Audit the pricing pages\"",
        );
        expect(PlansNote).toContain("nothing of it starts until the user approves it");
    });

    test("tells the run to work its step only, report briefly, then put the card up", () => {
        const note = PlanStepNote({ plan });

        expect(note).toContain("This run works step 2 only: Score them");
        expect(note).toContain("One step per run");
        expect(note).toContain("two or three sentences");
        expect(note).toContain("complete_plan_step");
        expect(note).toContain("Every finished step ends on a card");
        expect(note).toContain('"Continue to step 3"');
        expect(note).toContain('"Pause the plan"');
    });

    test("the last step ends the plan with its report alone, no card", () => {
        const note = PlanStepNote({ plan: { ...plan, current_step: 2 } });

        expect(note).toContain("This is the last step");
        expect(note).toContain("no card");
        expect(note).not.toContain("Finish the plan");
        expect(note).not.toContain("Every finished step ends on a card");
    });

    test("lists the steps with where each one stands and what it produced", () => {
        const note = PlanStepNote({ plan });

        expect(note).toContain("1. [done] Collect the pages - 14 pages");
        expect(note).toContain("2. [now] Score them");
        expect(note).toContain("3. [pending] Write it up");
    });

    test("an active plan elsewhere in the conversation leaves the plan where it is", () => {
        expect(PlanActiveNote({ plan })).toContain("leave the plan where it is");
    });

    test("an active plan lets an ordinary reply tick the step and ends on the card", () => {
        const note = PlanActiveNote({ plan });

        expect(note).toContain("work it now: finish it with complete_plan_step");
        expect(note).toContain('"Continue to step 3"');
        expect(note).toContain('"Pause the plan"');
        expect(note).toContain('status "paused"');
    });

    test("in Plan mode an active plan is refined, not worked", () => {
        const note = PlanActiveNote({ plan, plan_mode: true });

        expect(note).toContain("the plan is yours to pick up and refine here, not to work");
        expect(note).toContain("update_plan");
        expect(note).not.toContain("complete_plan_step");
        expect(PlanModeNote).toContain("The plan is the point of this mode");
        expect(PlanModeNote).toContain("refine it with update_plan as many times");
    });

    test("in Plan mode a waiting or paused plan is refined too", () => {
        expect(PlanWaitingNote({ plan: { ...plan, status: "planned" }, plan_mode: true })).toContain(
            "rewrite the steps with update_plan",
        );
        expect(PlanWaitingNote({ plan: { ...plan, status: "planned" } })).toContain("they make them on the card");
        expect(PlanPausedNote({ plan: { ...plan, status: "paused" }, plan_mode: true })).toContain(
            "the plan is yours to refine here with update_plan",
        );
        expect(PlanPausedNote({ plan: { ...plan, status: "paused" } })).toContain('status "active"');
    });

    test("a paused plan is the user's to resume", () => {
        expect(PlanPausedNote({ plan: { ...plan, status: "paused" } })).toContain("paused by the user");
    });
});


/**
 * A graphic was almost never drawn: the tool was there, and nothing
 * said when a picture was the better answer, so a bot made one only
 * when the user asked. The note now hands the bot the cases and the
 * tilt, and says how to draw without losing the message written with
 * it.
 */
describe("GraphicsNote", () => {
    test("tells the bot to draw the answer itself, without being asked", () => {
        expect(GraphicsNote).toContain("Nobody has to ask for a graphic");
        expect(GraphicsNote).toContain("make it with create_graphic, asked for or not");
        expect(GraphicsNote).toContain("When you're in two minds, make it");
        expect(GraphicsNote).not.toContain("\u2014");
    });

    test("names the cases where a picture beats a paragraph", () => {
        expect(GraphicsNote).toContain("two or more things compared, side by side");
        expect(GraphicsNote).toContain("a process, a flow, a sequence of steps");
        expect(GraphicsNote).toContain("a total broken into its parts");
        expect(GraphicsNote).toContain("a plan, a schedule, a deadline, a history");
    });

    test("says how to draw without losing the message written with it", () => {
        expect(GraphicsNote).toContain("a turn that calls a tool and writes the message sends nothing");
        expect(GraphicsNote).toContain("the app puts it under your message if you leave it out");
    });

    test("keeps the guardrail and the housekeeping", () => {
        expect(GraphicsNote).toContain("Don't make one for something a sentence or a short list says as well");
        expect(GraphicsNote).toContain("don't draw the same thing twice");
        expect(GraphicsNote).toContain("update_graphic replaces it");
    });

    test("a chat reply is told to consider a graphic while answering", () => {
        const note = chatReplyNote({ bot_id: 3 });

        expect(note).toContain("A graphic is often the better answer");
        expect(note).toContain("Don't wait to be asked for one");
        expect(note).not.toContain("\u2014");
    });
});

describe("open tasks digest", () => {
    test("names each open task with its ref and status", () => {
        const note = OpenTasksNote({
            tasks: [
                { id: 33, title: "Fix the hero crop", status: "doing" },
                { id: 46, title: null, status: "todo" },
            ],
        });

        expect(note).toContain("- [task:33] Fix the hero crop (doing)");
        expect(note).toContain("- [task:46] (todo)");
    });

    test("tells the run to keep the list true and never report a move it didn't make", () => {
        const note = OpenTasksNote({ tasks: [{ id: 1, title: "One", status: "blocked" }] });

        expect(note).toContain("Keep this list true as you work");
        expect(note).toContain("update_task");
    });

    test("reads a row whose columns are missing", () => {
        expect(OpenTasksNote({ tasks: [{}] })).toContain("- [task] (open)");
    });

    test("outside a workspace, each line says where its task lives", () => {
        const note = OpenTasksNote({
            bot_id: 21,
            workspace_id: null,
            tasks: [
                { id: 1, title: "Own work", status: "doing", bot_id: 21 },
                { id: 2, title: "Recheck invoices", status: "todo", bot_id: 21, workspace_id: 3, workspace_name: "Moduletrace LTD" },
                { id: 3, title: "Shared", status: "todo", workspace_id: 3, workspace_name: "Moduletrace LTD" },
                { id: 4, title: "Theirs", status: "blocked", bot_id: 22, bot_name: "SEO Expert", workspace_id: 3 },
            ],
        });

        expect(note).toContain("These are open for you now");
        expect(note).toContain("- [task:1] Own work (doing, your own list)");
        expect(note).toContain('- [task:2] Recheck invoices (todo, in [workspace:3] (the workspace "Moduletrace LTD"), yours)');
        expect(note).toContain('- [task:3] Shared (todo, in [workspace:3] (the workspace "Moduletrace LTD"), workspace-wide)');
        expect(note).toContain("- [task:4] Theirs (blocked, in [workspace:3], SEO Expert's)");
        expect(note).toContain("belongs to that workspace");
    });

    test("outside a workspace with only its own list, no workspace rule", () => {
        const note = OpenTasksNote({ bot_id: 21, tasks: [{ id: 1, title: "Own work", status: "doing", bot_id: 21 }] });

        expect(note).toContain("on your list now");
        expect(note).not.toContain("belongs to that workspace");
    });

    test("in a workspace, lines carry no place", () => {
        const note = OpenTasksNote({
            bot_id: 21,
            workspace_id: 3,
            tasks: [{ id: 2, title: "Recheck invoices", status: "todo", bot_id: 21, workspace_id: 3, workspace_name: "Moduletrace LTD" }],
        });

        expect(note).toContain("- [task:2] Recheck invoices (todo)");
        expect(note).not.toContain("belongs to that workspace");
    });
});
