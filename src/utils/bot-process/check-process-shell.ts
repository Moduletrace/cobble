import shellQuote from "@/src/utils/shell-quote";

type Params = {
    /**
     * The process's folder (`processDir`).
     */
    dir: string;
    run_key: string;
    /**
     * How much of the end of its output to print.
     */
    tail_bytes: number;
    /**
     * Cut a longer log to its last half. The process appends, so it goes on
     * writing where the cut ends.
     */
    log_max_bytes: number;
};

/**
 * The shell that reads how a background process is doing: a line for
 * `parseProcessCheck` (`COBBLE_PROCESS_STATE running|exited|gone <code>`),
 * then the end of its output. Whether it runs is read before its exit code,
 * which the wrapper writes before it ends, so one ending in between never
 * reads as gone. The marker in its environment, not the pid alone, says it
 * is the same process.
 */
export default function checkProcessShell({ dir, run_key, tail_bytes, log_max_bytes }: Params) {
    return `cd ${shellQuote({ text: dir })} 2>/dev/null || { echo "COBBLE_PROCESS_STATE gone -"; exit 0; }; \
pid=$(cat pid 2>/dev/null); state=gone; code=-; \
if [ -n "$pid" ] && grep -qzxF ${shellQuote({ text: `COBBLE_PROCESS=${run_key}` })} "/proc/$pid/environ" 2>/dev/null; then state=running; \
elif [ -f exit ]; then state=exited; code=$(cat exit); fi; \
echo "COBBLE_PROCESS_STATE $state $code"; \
if [ -f output.log ]; then \
if [ "$(wc -c < output.log)" -gt ${Math.floor(log_max_bytes)} ]; then tail -c ${Math.floor(log_max_bytes / 2)} output.log > output.cut && cat output.cut > output.log; rm -f output.cut; fi; \
tail -c ${Math.floor(tail_bytes)} output.log; fi`;
}
