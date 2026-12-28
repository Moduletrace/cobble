/**
 * The shell that ends every process of the account it runs as but the
 * background ones the app keeps track of (`COBBLE_PROCESS`): stopping a run
 * clears what it left behind, and a render started on purpose has a Stop of
 * its own.
 */
const endUnmarkedProcessesShell = `keep=" $(grep -lzE '^COBBLE_PROCESS=' /proc/[0-9]*/environ 2>/dev/null | cut -d/ -f3 | tr '\\n' ' ') "; \
for p in /proc/[0-9]*; do id=\${p#/proc/}; [ -O "$p" ] || continue; [ "$id" = "$$" ] && continue; [ "$id" = "$PPID" ] && continue; \
case "$keep" in *" $id "*) ;; *) kill -KILL "$id" 2>/dev/null;; esac; done; true`;

export default endUnmarkedProcessesShell;
