const HeredocMarker = /<<(-?)\s*(['"]?)([A-Za-z_][A-Za-z0-9_]*)\2/g;

type Marker = { strip_tabs: boolean; delimiter: string };

/**
 * Rewrites the heredocs of a Dockerfile (`RUN cat > a.json <<'EOF'`,
 * `RUN <<EOF`, `COPY <<EOF /path`) into plain one-line instructions, since
 * docker's `/build` without BuildKit drops a heredoc's lines without a
 * word and leaves the file empty. Each `RUN` with heredocs becomes its
 * whole shell text, base64-encoded and piped to `sh`, so the shell reads
 * the heredocs itself; a `COPY`/`ADD` heredoc becomes a `RUN` writing the
 * file. Every other line stays as written. Needs `sh` and `base64` in the
 * image, which any image a heredoc could run in has. `rewritten` pairs
 * each line it wrote with the instruction line it came from, so the build
 * output can show what was written rather than the encoded line.
 */
export default function expandDockerfileHeredocs({ dockerfile }: { dockerfile: string }) {
    const lines = dockerfile.replace(/\r\n/g, "\n").split("\n");
    const out: string[] = [];
    const rewritten: { line: string; original: string }[] = [];

    for (let index = 0; index < lines.length; index++) {
        const line = lines[index]!;
        const matched = line.match(/^(\s*)(RUN|COPY|ADD)\s+(.*)$/i);
        const rest = matched?.[3] || "";

        if (!matched || rest.trimStart().startsWith("[")) {
            out.push(line);
            continue;
        }

        const markers: Marker[] = [...unquoted({ text: rest }).matchAll(HeredocMarker)].map((found) => ({ strip_tabs: found[1] == "-", delimiter: found[3]! }));

        if (!markers.length) {
            out.push(line);
            continue;
        }

        const start = index;
        const bodies: string[] = [];
        let at = index + 1;

        for (const marker of markers) {
            const body: string[] = [];

            while (at < lines.length) {
                const raw = lines[at]!;
                const text = marker.strip_tabs ? raw.replace(/^\t+/, "") : raw;

                at++;

                if (text == marker.delimiter) break;

                body.push(text);
            }

            bodies.push(body.join("\n"));
        }

        index = at - 1;

        const instruction = matched[2]!.toUpperCase();
        const indent = matched[1]!;

        if (instruction == "RUN") {
            const command = rest.trim();
            const bare = markers.length == 1 && command.replace(HeredocMarker, "").trim() == "";
            const script = bare
                ? `${bodies[0]}\n`
                : `${command}\n${markers.map((marker, at) => `${bodies[at]}${bodies[at] ? "\n" : ""}${marker.delimiter}`).join("\n")}\n`;

            out.push(`${indent}RUN printf '%s' '${base64(script)}' | base64 -d | sh`);
            rewritten.push({ line: out[out.length - 1]!.trim(), original: line.trim() });
            continue;
        }

        const flags = rest.match(/--chmod=([0-7]{3,4})/);
        const destination = rest.replace(HeredocMarker, "").replace(/--\S+/g, "").trim();

        if (markers.length != 1 || !destination || /\s/.test(destination)) {
            out.push(...lines.slice(start, at));
            continue;
        }

        const quoted = `'${destination.replace(/'/g, `'\\''`)}'`;
        const chmod = flags ? ` && chmod ${flags[1]} ${quoted}` : "";

        out.push(
            `${indent}RUN mkdir -p "$(dirname ${quoted})" && printf '%s' '${base64(`${bodies[0]}\n`)}' | base64 -d > ${quoted}${chmod}`,
        );
        rewritten.push({ line: out[out.length - 1]!.trim(), original: line.trim() });
    }

    return { dockerfile: out.join("\n"), rewritten };
}

/**
 * The text with its quoted strings blanked out, so `echo "a << b"` holds
 * no heredoc; a quote right after `<<` is the delimiter's and stays.
 */
function unquoted({ text }: { text: string }) {
    return text.replace(/(<<-?\s*)?("[^"]*"|'[^']*')/g, (whole, marker: string | undefined) => (marker ? whole : " ".repeat(whole.length)));
}

function base64(text: string) {
    return Buffer.from(text, "utf8").toString("base64");
}
