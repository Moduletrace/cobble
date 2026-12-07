import { describe, expect, test } from "bun:test";
import expandDockerfileHeredocs from "./expand-dockerfile-heredocs";

const decoded = (line: string) => Buffer.from(line.match(/printf '%s' '([^']+)'/)![1]!, "base64").toString("utf8");

describe("expandDockerfileHeredocs", () => {
    test("a RUN heredoc becomes its shell text piped to sh", () => {
        const out = expandDockerfileHeredocs({
            dockerfile: `FROM node:20-alpine\nRUN cat > package.json <<'EOF'\n{\n  "name": "x"\n}\nEOF\nRUN npm install`,
        }).dockerfile.split("\n");

        expect(out).toHaveLength(3);
        expect(out[1]).toEndWith("| base64 -d | sh");
        expect(decoded(out[1]!)).toBe(`cat > package.json <<'EOF'\n{\n  "name": "x"\n}\nEOF\n`);
        expect(out[2]).toBe("RUN npm install");
    });

    test("a bare RUN heredoc is the script", () => {
        const out = expandDockerfileHeredocs({ dockerfile: `RUN <<EOF\napk add curl\necho done\nEOF` }).dockerfile;

        expect(decoded(out)).toBe("apk add curl\necho done\n");
    });

    test("two heredocs on one line, and <<- strips tabs", () => {
        const out = expandDockerfileHeredocs({ dockerfile: `RUN cat <<A > a && cat <<-B > b\none\nA\n\ttwo\n\tB\nCMD ["x"]` }).dockerfile.split("\n");

        expect(decoded(out[0]!)).toBe(`cat <<A > a && cat <<-B > b\none\nA\ntwo\nB\n`);
        expect(out[1]).toBe(`CMD ["x"]`);
    });

    test("a COPY heredoc writes the file", () => {
        const out = expandDockerfileHeredocs({ dockerfile: `COPY --chmod=755 <<EOF /app/run.sh\n#!/bin/sh\necho hi\nEOF` }).dockerfile;

        expect(out).toStartWith(`RUN mkdir -p "$(dirname '/app/run.sh')"`);
        expect(out).toEndWith(`> '/app/run.sh' && chmod 755 '/app/run.sh'`);
        expect(decoded(out)).toBe("#!/bin/sh\necho hi\n");
    });

    test("leaves a Dockerfile without heredocs alone", () => {
        const text = `FROM alpine:3\nRUN echo "a << b"\nCMD ["sh"]`;

        expect(expandDockerfileHeredocs({ dockerfile: text }).dockerfile).toBe(text);
    });

    test("pairs each written line with the one it came from", () => {
        const { rewritten } = expandDockerfileHeredocs({ dockerfile: `FROM alpine\nRUN cat > a <<EOF\nx\nEOF` });

        expect(rewritten).toHaveLength(1);
        expect(rewritten[0]!.original).toBe("RUN cat > a <<EOF");
        expect(rewritten[0]!.line).toStartWith("RUN printf");
    });
});
