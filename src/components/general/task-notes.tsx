import { useState } from "react";
import Button from "@moduletrace/twui/layout/Button";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import { AppData } from "@/src/data/app-data";
import type { TaskNote } from "@/src/types";
import TaskNoteRow from "./task-note-row";

type Props = {
    /**
     * Oldest first.
     */
    notes: TaskNote[];
};

/**
 * An opened task's log, oldest first. A long one opens on its latest notes,
 * with a button above them for the earlier ones.
 */
export default function TaskNotes({ notes }: Props) {
    const [all, setAll] = useState(false);
    const hidden = all ? 0 : Math.max(0, notes.length - AppData.TaskNotesShown);

    if (!notes.length) {
        return (
            <Span className="text-[13px] leading-[18px] text-ink-secondary">
                No notes yet. Bots log their progress here, and you can add your own.
            </Span>
        );
    }

    return (
        <Stack className="w-full gap-4! items-stretch">
            {hidden ? (
                <Button
                    title="Show the earlier notes"
                    type="button"
                    variant="ghost"
                    color="gray"
                    size="small"
                    onClick={() => setAll(true)}
                    className="self-start px-0! text-[12px] hover:bg-transparent! hover:underline"
                >
                    {`Show ${hidden} earlier note${hidden == 1 ? "" : "s"}`}
                </Button>
            ) : null}
            {notes.slice(hidden).map((note) => (
                <TaskNoteRow key={note.id} note={note} />
            ))}
        </Stack>
    );
}
