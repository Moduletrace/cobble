import { useContext, useState } from "react";
import Button from "@moduletrace/twui/layout/Button";
import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import Paper from "@moduletrace/twui/elements/Paper";
import Tag from "@moduletrace/twui/elements/Tag";
import { ChevronDown, ChevronRight, Square } from "lucide-react";
import postAdminApi from "@/src/layouts/bots/(functions)/post-admin-api";
import { AppContext } from "@/src/pages/__root";
import type { BotProcessOutput, BotProcessView } from "@/src/types";
import isReadOnlyUser from "@/src/utils/rbac/is-read-only-user";
import useNow from "../(hooks)/use-now";
import useProcessOutput from "../(hooks)/use-process-output";
import processRunTime from "../(utils)/process-run-time";
import processStateLabel from "../(utils)/process-state-label";
import ProcessText from "./process-text";

type Props = {
    process: BotProcessView;
    onChanged: () => void;
};

/**
 * One background process: what it is, where and for how long, the command,
 * and what it printed. Stop asks once more, since a render hours in can't be
 * picked up again.
 */
export default function BotProcessCard({ process, onChanged }: Props) {
    const { pageProps } = useContext(AppContext);
    const running = process.status == "running";
    const [shown, setShown] = useState(running);
    const [asking, setAsking] = useState(false);
    const [stopping, setStopping] = useState(false);
    const [stop_problem, setStopProblem] = useState("");
    const now = useNow({ active: running });
    const { output, problem } = useProcessOutput({ process_id: process.id, running, shown });
    const state = processStateLabel({ process });
    const can_stop = running && !isReadOnlyUser({ user_types: pageProps?.user_types || [] });
    const place = [process.computer_name, process.workspace_name].filter(Boolean).join(" · ");

    const stop = async () => {
        setStopping(true);
        setStopProblem("");

        const res = await postAdminApi<BotProcessOutput>({ path: "bots/stop-process", body: { process_id: process.id } }).catch(
            () => null,
        );

        setStopping(false);
        setAsking(false);

        if (!res?.success) setStopProblem(res?.msg || "It couldn't be stopped. Try again.");

        onChanged();
    };

    return (
        <Paper className="w-full p-4 gap-3! items-stretch rounded-default bg-surface dark:bg-surface border-hairline dark:border-hairline">
            <Row className="w-full flex-nowrap items-start gap-2!">
                <Stack className="min-w-0 grow gap-0.5! items-start">
                    <Span className="text-sm leading-5 font-bold text-ink wrap-anywhere">{process.title}</Span>
                    <Span className="text-[12px] leading-4 text-ink-secondary">
                        {running ? "Running for" : "Ran for"} {processRunTime({ process, now })} · {place}
                    </Span>
                </Stack>
                {running ? null : (
                    <Tag color={state.tone} className="shrink-0">
                        {state.title}
                    </Tag>
                )}
                {can_stop && !asking ? (
                    <Button
                        type="button"
                        size="small"
                        variant="outlined"
                        color="gray"
                        title="Stop this process"
                        beforeIcon={<Square size={12} aria-hidden />}
                        onClick={() => setAsking(true)}
                        className="shrink-0"
                    >
                        Stop
                    </Button>
                ) : null}
            </Row>
            {can_stop && asking ? (
                <Row className="w-full items-center gap-2!">
                    <Span className="min-w-0 grow text-[13px] leading-5 text-ink">
                        Stop it? It can't be picked up where it left off.
                    </Span>
                    <Button
                        type="button"
                        size="small"
                        variant="ghost"
                        color="gray"
                        title="Keep it running"
                        disabled={stopping}
                        onClick={() => setAsking(false)}
                    >
                        Keep running
                    </Button>
                    <Button type="button" size="small" color="error" title="Stop this process now" loading={stopping} onClick={stop}>
                        Stop it
                    </Button>
                </Row>
            ) : null}
            {stop_problem ? <Span className="text-[13px] leading-5 text-error">{stop_problem}</Span> : null}
            <Button
                type="button"
                size="small"
                variant="ghost"
                color="gray"
                title={shown ? "Hide the output" : "Show the output"}
                aria-expanded={shown}
                beforeIcon={shown ? <ChevronDown size={14} aria-hidden /> : <ChevronRight size={14} aria-hidden />}
                onClick={() => setShown(!shown)}
                className="self-start px-0!"
            >
                Output
            </Button>
            {shown ? (
                <Stack className="w-full gap-2! items-stretch">
                    <ProcessText text={`$ ${process.command}`} />
                    {problem && output === null ? (
                        <Span className="text-[13px] leading-5 text-ink-secondary">{problem}</Span>
                    ) : (
                        <ProcessText text={output === null ? "Reading..." : output || "Nothing printed yet."} follow />
                    )}
                </Stack>
            ) : null}
        </Paper>
    );
}
