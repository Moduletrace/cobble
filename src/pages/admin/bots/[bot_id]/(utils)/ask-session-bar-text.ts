import type { AskOverview } from "@/src/types";

type Params = {
    ask: Pick<AskOverview, "kind" | "requester_name">;
};

/**
 * What the bar over a session another bot opened says it is: a crew
 * request, or a task handed over.
 */
export default function askSessionBarText({ ask }: Params) {
    if (ask.kind == "hand_over") {
        return ask.requester_name
            ? `This session is a task ${ask.requester_name} handed over.`
            : "This session is a task handed over by another bot.";
    }

    return ask.requester_name
        ? `This session is a crew request from ${ask.requester_name}.`
        : "This session is a crew request.";
}
