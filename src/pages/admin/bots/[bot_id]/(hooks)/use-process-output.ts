import { useCallback, useEffect, useState } from "react";
import postAdminApi from "@/src/layouts/bots/(functions)/post-admin-api";
import type { BotProcessOutput } from "@/src/types";

type Params = {
    process_id: number;
    running: boolean;
    /**
     * Its output is on screen.
     */
    shown: boolean;
};

const PollMs = 5 * 1000;

/**
 * What a background process printed so far, read again every few seconds
 * while it runs and is on screen. Null until the first read.
 */
export default function useProcessOutput({ process_id, running, shown }: Params) {
    const [output, setOutput] = useState<string | null>(null);
    const [problem, setProblem] = useState("");

    const load = useCallback(async () => {
        const res = await postAdminApi<BotProcessOutput>({ path: "bots/process-output", body: { process_id } }).catch(() => null);

        if (res?.success && res.singleRes) {
            setOutput(res.singleRes.output);
            setProblem("");
        } else {
            setProblem(res?.msg || "Its output couldn't be read.");
        }
    }, [process_id]);

    useEffect(() => {
        if (!shown) return;

        let timer: ReturnType<typeof setTimeout> | undefined;
        let ended = false;

        const read = async () => {
            await load();

            if (running && !ended) timer = setTimeout(read, PollMs);
        };

        void read();

        return () => {
            ended = true;
            clearTimeout(timer);
        };
    }, [shown, running, load]);

    return { output, problem };
}
