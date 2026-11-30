import { describe, expect, test } from "bun:test";
import { renderToString } from "react-dom/server";
import ProposalDetailRow from "./proposal-detail-row";

describe("ProposalDetailRow", () => {
    test("renders a markdown brief instead of showing it raw", () => {
        const html = renderToString(
            <ProposalDetailRow label="Brief" value={"## Steps\n\n1. **Read** the call"} block markdown />,
        );

        expect(html).toContain("<li");
        expect(html).not.toContain("## Steps");
        expect(html).not.toContain("**Read**");
    });

    test("keeps a code-like value word for word", () => {
        const html = renderToString(<ProposalDetailRow label="Keeps running" value="./run.sh --flag **x**" block />);

        expect(html).toContain("./run.sh --flag **x**");
    });
});
