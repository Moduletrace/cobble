import { describe, expect, test } from "bun:test";
import rankConnectorTools, { type RankableConnectorTool } from "./rank-connector-tools";

const tool = ({ app, tool, description }: { app: string; tool: string; description: string }): RankableConnectorTool => ({
    name: `${app}__${tool}`,
    tool,
    app_name: app.charAt(0).toUpperCase() + app.slice(1),
    app_slug: app,
    description,
});

const Tools = [
    tool({ app: "gmail", tool: "GMAIL_FETCH_EMAILS", description: "Fetch a list of email messages from the inbox." }),
    tool({ app: "gmail", tool: "GMAIL_SEND_EMAIL", description: "Send an email message to one or more recipients." }),
    tool({ app: "gmail", tool: "GMAIL_CREATE_EMAIL_DRAFT", description: "Create a draft email without sending it." }),
    tool({ app: "slack", tool: "SLACK_SEND_MESSAGE", description: "Post a message to a Slack channel." }),
    tool({ app: "github", tool: "GITHUB_CREATE_AN_ISSUE", description: "Create a new issue in a repository." }),
];

describe("rankConnectorTools", () => {
    test("puts the tool whose name is the request first", () => {
        const found = rankConnectorTools({ tools: Tools, query: "send an email", limit: 3 });

        expect(found[0]!.tool).toBe("GMAIL_SEND_EMAIL");
    });

    test("reads plural and -ing forms as the plain word", () => {
        const found = rankConnectorTools({ tools: Tools, query: "fetching emails", limit: 1 });

        expect(found[0]!.tool).toBe("GMAIL_FETCH_EMAILS");
    });

    test("an app's name narrows the match", () => {
        const found = rankConnectorTools({ tools: Tools, query: "slack send message", limit: 2 });

        expect(found[0]!.tool).toBe("SLACK_SEND_MESSAGE");
    });

    test("a word inside an app's name still finds it", () => {
        const found = rankConnectorTools({ tools: Tools, query: "mail draft", limit: 1 });

        expect(found[0]!.tool).toBe("GMAIL_CREATE_EMAIL_DRAFT");
    });

    test("nothing that matches no word, and an empty query lists in order", () => {
        expect(rankConnectorTools({ tools: Tools, query: "calendar", limit: 5 })).toEqual([]);
        expect(rankConnectorTools({ tools: Tools, query: "", limit: 2 }).map((entry) => entry.tool)).toEqual([
            "GMAIL_FETCH_EMAILS",
            "GMAIL_SEND_EMAIL",
        ]);
    });
});
