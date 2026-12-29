import { useContext, useRef, useState } from "react";
import { Pencil, Plus } from "lucide-react";
import Button from "@moduletrace/twui/layout/Button";
import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import { OpenTaskStatuses } from "@/src/dict/task-dict";
import type { TaskDetail, TaskFile, TaskWithNames } from "@/src/types";
import TaskFileRow from "@/src/components/general/task-file-row";
import HandOverForm from "@/src/components/general/hand-over-form";
import TaskForm from "@/src/components/general/task-form";
import TaskStatusChip from "@/src/components/general/task-status-chip";
import TaskStatusSwitch from "@/src/components/general/task-status-switch";
import TaskTabPanel from "@/src/components/general/task-tab-panel";
import TabButton from "@/src/components/general/tab-button";
import TaskNotes from "@/src/components/general/task-notes";
import TaskNoteForm from "@/src/components/general/task-note-form";
import AddModalShell from "@/src/layouts/bots/(partials)/add-modal-shell";
import BotAvatar from "@/src/components/general/bot-avatar";
import TaskFactRow from "@/src/components/general/task-fact-row";
import TaskSubtaskRow from "@/src/components/general/task-subtask-row";
import TaskSubtasksModal from "@/src/components/general/task-subtasks-modal";
import TaskActionsMenu from "@/src/components/general/task-actions-menu";
import TaskChatBotPickerModal from "@/src/components/general/task-chat-bot-picker-modal";
import openTaskChat from "@/src/functions/frontend/open-task-chat";
import isReadOnlyUser from "@/src/utils/rbac/is-read-only-user";
import SubtaskLinkForm from "@/src/components/general/subtask-link-form";
import MarkdownText from "@/src/components/general/markdown-text";
import type { BotFace } from "@/src/dict/bot-dict";
import { AppContext } from "@/src/pages/__root";
import { AppData } from "@/src/data/app-data";
import botStoneProps from "@/src/utils/bot-stone-props";
import relativeTime from "@/src/utils/relative-time";
import fetchApi from "@moduletrace/twui/utils/fetch/fetchApi";
import type { APIResponseObject } from "@moduletrace/bunext/types";

type Props = {
    task: TaskDetail;
    /**
     * A crew manager can change it, file onto it and delete it.
     */
    can_manage?: boolean;
    /**
     * Opens one of its subtasks in place, so a split task is one click deep.
     */
    onOpenSubtask?: (subtask: TaskWithNames) => void;
    /**
     * Opens the workspace-wide task it is a subtask of, when it is one.
     */
    onOpenParent?: (parent: { id: number; title?: string }) => void;
    onChanged: (task: TaskDetail, msg?: string) => void;
    onDeleted: () => void;
};

type TaskTab = "brief" | "subtasks" | "files" | "notes";

/**
 * One task opened: its status (a crew manager moves it along), what it waits
 * on, who has it and where, who added it and when it last moved, then a tab
 * each for its brief, its subtasks when it is workspace-wide, its files (each
 * opening its bytes) and its notes, oldest first, with a box to add one. Editing, handing over and making it a subtask open in a modal of
 * their own on top, so the task (and a note being typed) stays underneath.
 */
export default function TaskDetailPanel({
    task,
    can_manage,
    onOpenSubtask,
    onOpenParent,
    onChanged,
    onDeleted,
}: Props) {
    const { pageProps } = useContext(AppContext);
    const [editing, setEditing] = useState(false);
    const [handing_over, setHandingOver] = useState(false);
    const [linking, setLinking] = useState(false);
    const [showing_parts, setShowingParts] = useState(false);
    const [picking_bot, setPickingBot] = useState(false);
    const [tab, setTab] = useState<TaskTab>(task.description ? "brief" : "notes");
    const [busy, setBusy] = useState(false);
    const [status, setStatus] = useState<string>();
    const file_input = useRef<HTMLInputElement>(null);

    const run = async (params: {
        path: string;
        body: Record<string, unknown> | FormData;
        done: string;
    }) => {
        if (busy) return;

        setBusy(true);
        setStatus(undefined);

        const res = await fetchApi<
            Record<string, unknown>,
            APIResponseObject<TaskDetail>
        >(`/api/admin/${params.path}`, { method: "POST", body: params.body });

        setBusy(false);

        if (!res.success || !res.singleRes) {
            setStatus(res.msg || "That didn't work.");
            return;
        }

        setStatus(params.done);
        onChanged(res.singleRes, params.done);
    };

    const attach = async (file: File) => {
        if (busy) return;

        if (file.size > AppData.BotAttachmentMaxBytes) {
            setStatus(`Files can be up to ${AppData.BotAttachmentMaxMb} MB.`);
            return;
        }

        const body = new FormData();
        body.append("file", file);
        body.append("task_id", String(task.id));
        body.append("kind", "deliverable");

        await run({
            path: "tasks/attach-file",
            body,
            done: `${file.name} added as a deliverable.`,
        });
    };

    const detach = async ({ file }: { file: TaskFile }) => {
        if (
            !window.confirm(`Unlink ${file.name || "this file"} from the task?`)
        )
            return;

        await run({
            path: "tasks/detach-file",
            body: { task_id: Number(task.id), task_media_id: Number(file.id) },
            done: "File unlinked.",
        });
    };

    /**
     * Opens the task's chat thread: with its bot, or after picking one for a
     * workspace-wide task.
     */
    const openChat = async () => {
        if (!task.bot_id) {
            setPickingBot(true);
            return;
        }

        setBusy(true);
        setStatus(undefined);
        const reason = await openTaskChat({ task_id: Number(task.id) });
        setBusy(false);
        setStatus(reason);
    };

    const deleteTask = async () => {
        if (!window.confirm(`Delete "${task.title}"? Its notes and links go with it.`)) return;

        setBusy(true);
        const res = await fetchApi<Record<string, unknown>, APIResponseObject>("/api/admin/tasks/delete-task", {
            method: "POST",
            body: { task_id: Number(task.id) },
        });
        setBusy(false);

        if (!res.success) {
            setStatus(res.msg || "That didn't work.");
            return;
        }

        onDeleted();
    };

    const deliverables = task.files.filter((file) => file.kind != "reference");
    const references = task.files.filter((file) => file.kind == "reference");
    const subtasks = task.subtasks || [];
    const open_parts = subtasks.filter((subtask) =>
        (OpenTaskStatuses as readonly string[]).includes(subtask.status || ""),
    ).length;
    /**
     * Only a workspace-wide task is split, and it can stop being one while
     * its subtasks are on show.
     */
    const split = Boolean(task.workspace_id && !task.bot_id);
    const shown_tab = tab == "subtasks" && !split ? "brief" : tab;
    /**
     * Anyone who writes can add a note, and talk the task through with its bot: the chat is a
     * thread of its own, and the server checks they chat with that bot there.
     */
    const can_write = !isReadOnlyUser({ user_types: pageProps?.user_types });

    return (
        <Stack className="w-full gap-5! items-stretch">
            <Row className="w-full gap-2! flex-nowrap items-center">
                {can_manage ? (
                    <TaskStatusSwitch
                        status={task.status}
                        disabled={busy}
                        onMove={(next) =>
                            run({
                                path: "tasks/save-task",
                                body: {
                                    task_id: Number(task.id),
                                    status: next,
                                },
                                done: "Status changed.",
                            })
                        }
                    />
                ) : (
                    <TaskStatusChip status={task.status} />
                )}
                <Row className="ml-auto shrink-0">
                    <TaskActionsMenu
                        task={task}
                        can_manage={can_manage}
                        can_chat={can_write}
                        busy={busy}
                        onChat={() => openChat().catch(() => {})}
                        onHandOver={() => setHandingOver(true)}
                        onMakeWorkspaceWide={() => {
                            if (
                                !window.confirm(
                                    `Make "${task.title}" workspace-wide? It stops being ${task.bot_name || "this bot"}'s, and every bot in ${task.workspace_name || "the workspace"} works on it.`,
                                )
                            )
                                return;

                            run({
                                path: "tasks/make-workspace-wide",
                                body: { task_id: Number(task.id) },
                                done: "It's workspace-wide now.",
                            }).catch(() => {});
                        }}
                        onLinkSubtask={() => setLinking(true)}
                        onUnlinkParent={() => {
                            if (
                                !window.confirm(
                                    `Unlink "${task.title}" from task #${task.parent_task_id}? It becomes a task of its own.`,
                                )
                            )
                                return;

                            run({
                                path: "tasks/detach-subtask",
                                body: { task_id: Number(task.id) },
                                done: "It's a task of its own now.",
                            }).catch(() => {});
                        }}
                        onEdit={() => setEditing(true)}
                        onDelete={() => deleteTask().catch(() => {})}
                    />
                </Row>
            </Row>
            {task.bot_id ? null : (
                <TaskChatBotPickerModal
                    open={picking_bot}
                    setOpen={setPickingBot}
                    task_id={Number(task.id)}
                    title={task.title}
                    workspace_name={task.workspace_name}
                />
            )}

            {status ? (
                <Span
                    role="status"
                    className="text-[13px] leading-[18px] text-ink-secondary"
                >
                    {status}
                </Span>
            ) : null}

            {task.status == "blocked" && task.blocked_reason ? (
                <Stack className="w-full gap-1! items-stretch rounded-default border border-solid border-ink bg-surface px-3 py-2.5">
                    <Span className="text-[13px] font-bold leading-[18px] text-ink">
                        Waiting on you
                    </Span>
                    <MarkdownText text={task.blocked_reason} />
                </Stack>
            ) : null}

            <Stack className="w-full gap-x-6! gap-y-2! items-stretch sm:grid sm:grid-cols-2">
                <TaskFactRow label="Who has it">
                    {task.bot_id ? (
                        <>
                            <BotAvatar
                                image_media_id={task.bot_image_media_id}
                                {...botStoneProps({
                                    color: task.bot_color,
                                    stone: task.bot_stone,
                                    hue: task.bot_hue,
                                })}
                                face={(task.bot_face || "idle") as BotFace}
                                size={18}
                            />
                            <Span className="min-w-0 truncate">
                                {task.bot_name || `Bot ${task.bot_id}`}
                            </Span>
                        </>
                    ) : (
                        <Span className="text-ink-secondary">
                            {task.workspace_id
                                ? "Every bot in the workspace (workspace-wide)"
                                : "No bot"}
                        </Span>
                    )}
                </TaskFactRow>
                <TaskFactRow label="Where">
                    <Span className="min-w-0 truncate">
                        {task.workspace_id
                            ? task.workspace_name ||
                              `Workspace ${task.workspace_id}`
                            : `${task.bot_name || "The bot"}'s own list`}
                    </Span>
                </TaskFactRow>
                {task.parent_task_id ? (
                    <TaskFactRow label="Parent task" wide>
                        {onOpenParent ? (
                            <Button
                                title="Open the task this is a subtask of"
                                type="button"
                                variant="ghost"
                                color="text"
                                size="small"
                                onClick={() =>
                                    onOpenParent({
                                        id: Number(task.parent_task_id),
                                        title: task.parent_title || undefined,
                                    })
                                }
                                className="px-0! h-auto! py-0! text-[13px]! font-normal! leading-[18px]! text-ink! hover:underline min-w-0 [&_.twui-button-content-wrapper]:min-w-0"
                            >
                                <Span className="truncate">{`#${task.parent_task_id}${task.parent_title ? ` ${task.parent_title}` : ""}`}</Span>
                            </Button>
                        ) : (
                            <Span className="min-w-0 truncate">
                                {`#${task.parent_task_id}${task.parent_title ? ` ${task.parent_title}` : ""}`}
                            </Span>
                        )}
                    </TaskFactRow>
                ) : null}
                <TaskFactRow label="Added">
                    <Span className="min-w-0 truncate">
                        {[
                            task.created_by_bot_id
                                ? `By ${task.created_by_bot_name || `bot ${task.created_by_bot_id}`}`
                                : task.created_by_user_id
                                  ? task.created_by_user_id ==
                                    pageProps?.user?.id
                                      ? "By you"
                                      : `By ${task.created_by_user_name || "a user"}`
                                  : task.origin == "bot"
                                    ? "By a bot"
                                    : "By hand",
                            task.created_at
                                ? relativeTime({ at: Number(task.created_at) })
                                : null,
                        ]
                            .filter(Boolean)
                            .join(" · ")}
                    </Span>
                </TaskFactRow>
                {task.updated_at ? (
                    <TaskFactRow label="Last moved">
                        <Span>
                            {relativeTime({ at: Number(task.updated_at) })}
                        </Span>
                    </TaskFactRow>
                ) : null}
                {task.completed_at ? (
                    <TaskFactRow label="Finished">
                        <Span>
                            {relativeTime({ at: Number(task.completed_at) })}
                        </Span>
                    </TaskFactRow>
                ) : null}
            </Stack>

            <Row
                role="tablist"
                aria-label="About the task"
                className="w-full gap-1! border-0 border-b border-solid border-hairline pb-2"
            >
                <TabButton primary title="Brief" active={shown_tab == "brief"} onPick={() => setTab("brief")} />
                {split ? (
                    <TabButton
                        primary
                        title={subtasks.length ? `Subtasks ${subtasks.length}` : "Subtasks"}
                        active={shown_tab == "subtasks"}
                        onPick={() => setTab("subtasks")}
                    />
                ) : null}
                <TabButton
                    primary
                    title={task.files.length ? `Files ${task.files.length}` : "Files"}
                    active={shown_tab == "files"}
                    onPick={() => setTab("files")}
                />
                <TabButton
                    primary
                    title={task.notes.length ? `Notes ${task.notes.length}` : "Notes"}
                    active={shown_tab == "notes"}
                    onPick={() => setTab("notes")}
                />
            </Row>

            <TaskTabPanel
                label="Brief"
                active={shown_tab == "brief"}
                action={
                    can_manage ? (
                        <Button
                            title="Edit the task"
                            type="button"
                            variant="ghost"
                            color="gray"
                            size="small"
                            disabled={busy}
                            beforeIcon={<Pencil size={14} aria-hidden />}
                            onClick={() => setEditing(true)}
                        >
                            Edit
                        </Button>
                    ) : undefined
                }
            >
                {task.description ? (
                    <MarkdownText text={task.description} />
                ) : (
                    <Span className="text-[13px] leading-[18px] text-ink-secondary">
                        No brief yet.
                    </Span>
                )}
            </TaskTabPanel>

            {split ? (
                <TaskTabPanel
                    label="Subtasks"
                    active={shown_tab == "subtasks"}
                    lead={subtasks.length ? (open_parts ? `${open_parts} still open` : "All done") : undefined}
                >
                    {subtasks.length ? (
                        <Stack className="w-full gap-0! items-stretch">
                            {subtasks
                                .slice(0, AppData.TaskSubtasksShown)
                                .map((subtask) => (
                                    <TaskSubtaskRow
                                        key={subtask.id}
                                        subtask={subtask}
                                        onOpen={() => onOpenSubtask?.(subtask)}
                                    />
                                ))}
                        </Stack>
                    ) : (
                        <Span className="text-[13px] leading-[18px] text-ink-secondary">
                            Not split yet: every bot here works on it as one
                            task.
                        </Span>
                    )}
                    {subtasks.length > AppData.TaskSubtasksShown ? (
                        <Row className="justify-end">
                            <Button
                                title="Open every subtask of this task"
                                type="button"
                                variant="ghost"
                                color="gray"
                                size="small"
                                onClick={() => setShowingParts(true)}
                                className="px-2! text-[12px]"
                            >
                                {`View all ${subtasks.length} subtasks`}
                            </Button>
                        </Row>
                    ) : null}
                </TaskTabPanel>
            ) : null}

            <TaskSubtasksModal
                open={showing_parts}
                setOpen={setShowingParts}
                task={task}
                subtasks={subtasks}
                onOpenSubtask={(subtask) => {
                    setShowingParts(false);
                    onOpenSubtask?.(subtask);
                }}
            />

            <TaskTabPanel
                label="Files"
                active={shown_tab == "files"}
                lead="What it produced, and what it needs"
                action={
                    can_manage ? (
                        <>
                            <input
                                ref={file_input}
                                type="file"
                                className="hidden"
                                onChange={(event) => {
                                    const file = event.target.files?.[0];
                                    if (file) attach(file).catch(() => {});
                                    event.target.value = "";
                                }}
                            />
                            <Button
                                title="Add a file as a deliverable"
                                type="button"
                                variant="ghost"
                                color="gray"
                                size="small"
                                disabled={busy}
                                beforeIcon={<Plus size={14} aria-hidden />}
                                onClick={() => file_input.current?.click()}
                            >
                                Add file
                            </Button>
                        </>
                    ) : undefined
                }
            >
                {task.files.length ? (
                    <Stack className="w-full gap-0! items-stretch rounded-default border border-solid border-hairline">
                        {[...deliverables, ...references].map((file) => (
                            <TaskFileRow
                                key={file.id}
                                file={file}
                                busy={busy}
                                onDetach={
                                    can_manage
                                        ? () => detach({ file })
                                        : undefined
                                }
                            />
                        ))}
                    </Stack>
                ) : (
                    <Span className="text-[13px] leading-[18px] text-ink-secondary">
                        Nothing filed yet.
                    </Span>
                )}
            </TaskTabPanel>

            <TaskTabPanel label="Notes" active={shown_tab == "notes"}>
                <TaskNotes notes={task.notes} />
                {can_write ? (
                    <TaskNoteForm
                        task_id={Number(task.id)}
                        onAdded={({ task: saved }) => onChanged(saved, "Note added.")}
                    />
                ) : null}
            </TaskTabPanel>

            <AddModalShell
                open={editing}
                setOpen={setEditing}
                title="Edit task"
                description={task.title}
                wide
            >
                {editing ? (
                    <Stack className="w-full mt-6 items-stretch">
                        <TaskForm
                            task={task}
                            onCancel={() => setEditing(false)}
                            onSaved={(saved, msg) => {
                                setEditing(false);
                                onChanged(saved, msg);
                            }}
                        />
                    </Stack>
                ) : null}
            </AddModalShell>
            <AddModalShell
                open={handing_over}
                setOpen={setHandingOver}
                title="Hand over task"
                description={task.title}
            >
                {handing_over ? (
                    <Stack className="w-full mt-6 items-stretch">
                        <HandOverForm<TaskDetail>
                            what={`"${task.title}"`}
                            targets_path="tasks/hand-over-targets"
                            submit_path="tasks/hand-over-task"
                            body={{ task_id: Number(task.id) }}
                            with_note
                            with_start
                            onCancel={() => setHandingOver(false)}
                            onHandedOver={({ saved, msg }) => {
                                setHandingOver(false);
                                onChanged(saved, msg);
                            }}
                        />
                    </Stack>
                ) : null}
            </AddModalShell>
            <AddModalShell
                open={linking}
                setOpen={setLinking}
                title="Make it a subtask"
                description={task.title}
            >
                {linking ? (
                    <Stack className="w-full mt-6 items-stretch">
                        <SubtaskLinkForm
                            task={task}
                            onCancel={() => setLinking(false)}
                            onLinked={(saved, msg) => {
                                setLinking(false);
                                onChanged(saved, msg);
                            }}
                        />
                    </Stack>
                ) : null}
            </AddModalShell>
        </Stack>
    );
}
