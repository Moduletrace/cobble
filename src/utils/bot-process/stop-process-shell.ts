import shellQuote from "@/src/utils/shell-quote";

type Params = {
    dir: string;
    run_key: string;
    /**
     * How long it gets to end by itself after SIGTERM.
     */
    stop_seconds: number;
};

/**
 * The shell that ends a background process and everything it started: the
 * processes carrying its marker, so a child that left its session goes too,
 * and the ones in its session, so one that dropped its environment (sudo)
 * does as well. TERM first, KILL for what is still there. An exit code is
 * left behind when it wrote none, so its folder is cleared with the others.
 * Fails when something is still running.
 */
export default function stopProcessShell({ dir, run_key, stop_seconds }: Params) {
    const marker = shellQuote({ text: `COBBLE_PROCESS=${run_key}` });
    const quoted = shellQuote({ text: dir });

    return `sid=$(cat ${quoted}/pid 2>/dev/null); grep -qzxF ${marker} "/proc/\${sid:-none}/environ" 2>/dev/null || sid=; \
alive() { { grep -lzxF ${marker} /proc/[0-9]*/environ 2>/dev/null | cut -d/ -f3; [ -n "$sid" ] && ps -o pid= -s "$sid" 2>/dev/null; } | tr -d ' ' | sort -u; }; \
end() { for p in $found; do kill "$1" "$p" 2>/dev/null || sudo -n kill "$1" "$p" 2>/dev/null; done; }; \
found=$(alive); end -TERM; \
for _ in $(seq 1 ${Math.max(1, Math.round(stop_seconds * 2))}); do found=$(alive); [ -z "$found" ] && break; sleep 0.5; done; \
[ -n "$found" ] && { end -KILL; sleep 0.3; }; \
[ -d ${quoted} ] && [ ! -f ${quoted}/exit ] && echo 143 > ${quoted}/exit; \
[ -z "$(alive)" ]`;
}
