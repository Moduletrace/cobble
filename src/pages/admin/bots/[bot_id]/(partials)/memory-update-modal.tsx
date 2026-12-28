import { useEffect, useState } from "react";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import AddModalShell from "@/src/layouts/bots/(partials)/add-modal-shell";
import postAdminApi from "@/src/layouts/bots/(functions)/post-admin-api";
import type { BotMemoryUpdateView } from "@/src/types";
import fetchMemoryUpdate from "../(functions)/fetch-memory-update";
import MemoryUpdateRow from "./memory-update-row";

type Props = {
    memory_update_id: number;
    open: boolean;
    onClose: () => void;
};

/**
 * What a memory review saved from the conversation, read when it opens:
 * each line with the user's words behind it, and an Undo of its own.
 */
export default function MemoryUpdateModal({ memory_update_id, open, onClose }: Props) {
    const [view, setView] = useState<BotMemoryUpdateView | null>(null);
    const [error, setError] = useState<string>();
    const [undoing, setUndoing] = useState<number | null>(null);

    useEffect(() => {
        if (!open) return;

        let current = true;

        setError(undefined);
        fetchMemoryUpdate({ memory_update_id })
            .then((res) => {
                if (!current) return;
                if (res.success && res.singleRes) setView(res.singleRes);
                else setError(res.msg || "Couldn't read what was remembered.");
            })
            .catch(() => {
                if (current) setError("Couldn't read what was remembered.");
            });

        return () => {
            current = false;
        };
    }, [open, memory_update_id]);

    async function undo(index: number) {
        setUndoing(index);
        setError(undefined);

        try {
            const res = await postAdminApi<BotMemoryUpdateView>({
                path: "memory-updates/undo-memory-update",
                body: { memory_update_id, index },
            });

            if (res.success && res.singleRes) setView(res.singleRes);
            else setError(res.msg || "Couldn't undo it.");
        } catch {
            setError("Couldn't undo it.");
        } finally {
            setUndoing(null);
        }
    }

    return (
        <AddModalShell
            open={open}
            setOpen={(next) => {
                if (!next) onClose();
            }}
            title="Memory updated"
            description="Saved from what you said here, once the conversation went quiet."
        >
            <Stack className="w-full gap-4! items-stretch">
                {view?.edits.map((edit, index) => (
                    <MemoryUpdateRow
                        key={index}
                        edit={edit}
                        busy={undoing == index}
                        disabled={undoing !== null}
                        onUndo={() => void undo(index)}
                    />
                ))}
                {!view && !error ? <Span className="text-[13px] leading-[18px] text-ink-secondary">Loading...</Span> : null}
                {error ? <Span className="text-[13px] leading-[18px] text-ink">{error}</Span> : null}
            </Stack>
        </AddModalShell>
    );
}
