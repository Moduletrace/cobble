import shellQuote from "@/src/utils/shell-quote";

type Params = {
    /**
     * The bot's bash command.
     */
    command: string;
    dir: string;
    run_key: string;
    /**
     * How long to wait for one that ends at once.
     */
    wait_seconds: number;
    /**
     * Folders of processes that ended this many days ago are removed.
     */
    keep_days: number;
};

/**
 * Runs the bot's command and writes its exit code, the last thing it does.
 * Its own pid is the process's, and the session's leader.
 */
const Wrapper = `#!/bin/bash
echo $$ > "$1/pid"
bash "$1/command.sh" >> "$1/output.log" 2>&1 < /dev/null
code=$?
echo "$code" > "$1/exit.tmp" && mv "$1/exit.tmp" "$1/exit"
`;

/**
 * The shell that starts a background process from the current folder, with
 * the current environment: a session of its own (`setsid`), so neither the
 * end of this command nor of the run touches it, marked in its environment
 * (`COBBLE_PROCESS`) so it and its children are found again. Returns once it
 * has ended or `wait_seconds` have passed.
 */
export default function startProcessShell({ command, dir, run_key, wait_seconds, keep_days }: Params) {
    const quoted = shellQuote({ text: dir });
    const parent = shellQuote({ text: dir.replace(/\/[^/]+$/, "") });
    const encode = (text: string) => Buffer.from(text, "utf8").toString("base64");

    return `command -v setsid >/dev/null 2>&1 && command -v bash >/dev/null 2>&1 && [ -d /proc/self ] || { echo "This computer can't run background processes: they need Linux with bash and setsid."; exit 97; }; \
(umask 077; mkdir -p ${quoted} && printf %s ${encode(`${command}\n`)} | base64 -d > ${quoted}/command.sh && printf %s ${encode(Wrapper)} | base64 -d > ${quoted}/run.sh) || { echo "Its folder couldn't be made."; exit 98; }; \
find ${parent} -mindepth 2 -maxdepth 2 -name exit -mtime +${Math.floor(keep_days)} 2>/dev/null | while read -r old; do rm -rf "\${old%/exit}"; done; \
{ COBBLE_PROCESS=${shellQuote({ text: run_key })} setsid bash ${quoted}/run.sh ${quoted} < /dev/null > /dev/null 2>&1 & }; \
for _ in $(seq 1 ${Math.max(1, Math.round(wait_seconds * 10))}); do [ -f ${quoted}/exit ] && break; sleep 0.1; done; \
[ -f ${quoted}/pid ] || { echo "It didn't start."; exit 99; }`;
}
