import { useEffect, useState } from "react";
import Checkbox from "@moduletrace/twui/form/Checkbox";
import Form from "@moduletrace/twui/form/Form";
import SearchSelect from "@moduletrace/twui/form/SearchSelect";
import Textarea from "@moduletrace/twui/form/Textarea";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import postAdminApi from "@/src/layouts/bots/(functions)/post-admin-api";
import AddFormActions from "@/src/layouts/bots/(partials)/add-form-actions";
import type { HandOverTarget } from "@/src/types";

type Props<T> = {
    /**
     * What is handed over, for the confirm ("the task "Draft the post"").
     */
    what: string;
    /**
     * Under `/api/admin/`: who it can go to, and the hand-over itself.
     * Both get `body`; the hand-over also the picked `bot_id`.
     */
    targets_path: string;
    submit_path: string;
    body: Record<string, unknown>;
    /**
     * Offer a note added to the brief (a task's hand-over).
     */
    with_note?: boolean;
    /**
     * Offer to start the work now (a task's hand-over). Off by default:
     * handing a task over only moves it, it never starts the work unless
     * the user asks for that here.
     */
    with_start?: boolean;
    onHandedOver: (params: { saved: T; msg: string }) => void;
    onCancel: () => void;
};

/**
 * Picks the bot a task or routine goes to (the ones already where it runs,
 * loaded when the form opens, searched by name; none picked for the user
 * unless there is only one) and hands it over. Shared by the task panel
 * and both routine lists.
 */
export default function HandOverForm<T extends { [k: string]: any }>({
    what,
    targets_path,
    submit_path,
    body,
    with_note,
    with_start,
    onHandedOver,
    onCancel,
}: Props<T>) {
    const [targets, setTargets] = useState<HandOverTarget[]>();
    const [bot_id, setBotId] = useState<number>();
    const [note, setNote] = useState("");
    const [start, setStart] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string>();

    useEffect(() => {
        postAdminApi<HandOverTarget>({ path: targets_path, body }).then((res) => {
            if (!res.success) {
                setError(res.msg || "Couldn't load the bots.");
                setTargets([]);
                return;
            }

            const list = (res.payload || []) as HandOverTarget[];

            setTargets(list);
            setBotId(list.length == 1 ? list[0]?.id : undefined);
        });
    }, [targets_path]);

    const submit = async () => {
        if (loading) return;

        const target = targets?.find((it) => it.id == bot_id);

        if (!target) {
            setError("Pick a bot.");
            return;
        }

        if (!window.confirm(`Hand ${what} over to ${target.name}${with_start && start ? " and start it now" : ""}?`)) return;

        setLoading(true);
        setError(undefined);

        const res = await postAdminApi<T>({
            path: submit_path,
            body: {
                ...body,
                bot_id: target.id,
                instructions: with_note && note.trim() ? note : undefined,
                ...(with_start ? { start } : {}),
            },
        });

        setLoading(false);

        if (!res.success || !res.singleRes) {
            setError(res.msg || "Couldn't hand it over.");
            return;
        }

        onHandedOver({ saved: res.singleRes, msg: res.msg || `Handed over to ${target.name}.` });
    };

    return (
        <Form onSubmit={submit} className="w-full gap-3! items-stretch">
            <Stack className="gap-3! items-stretch">
                {!targets ? (
                    <Span className="text-[13px] leading-[18px] text-ink-secondary">Loading the bots...</Span>
                ) : targets.length ? (
                    <SearchSelect
                        id="hand-over-bot"
                        title="Hand over to"
                        label="Hand over to"
                        showLabel
                        placeholder="Search the bots"
                        disabled={loading}
                        options={targets.map((it) => ({ title: it.name, value: String(it.id) }))}
                        defaultValues={targets.length == 1 ? [String(targets[0]!.id)] : undefined}
                        changeHandler={(value) => {
                            setBotId(Number(value) || undefined);
                            setError(undefined);
                        }}
                    />
                ) : (
                    <Span className="text-[13px] leading-[18px] text-ink-secondary">
                        No other bot works where this runs. Add one there first.
                    </Span>
                )}
                {with_note && targets?.length ? (
                    <Textarea
                        label="Note for the brief"
                        value={note}
                        changeHandler={setNote}
                        placeholder="Anything they should know beyond the task's own brief."
                        rows={3}
                        disabled={loading}
                    />
                ) : null}
                {with_start && targets?.length ? (
                    <Checkbox
                        title="Start it now"
                        label="Start it now"
                        info="Left off, the task only moves: it lands on their list as to do, and nothing runs until they're told to start."
                        checked={start}
                        clickDispatchHandler={setStart}
                        wrap
                    />
                ) : null}
                <AddFormActions submit_label="Hand over" loading={loading} error={error} onCancel={onCancel} />
            </Stack>
        </Form>
    );
}
