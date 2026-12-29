import pushUserTurn from "@/src/harness/text/push-user-turn";
import type { HarnessMessage } from "@/src/harness/types";

type Params = {
    messages: HarnessMessage[];
    now?: Date;
};

/**
 * The messages with the time a run starts at, told at the very end of what
 * it is sent. Never in the system prompt or a tool's description: providers
 * cache a prompt up to the first character that changed, so a clock up there
 * made every reply pay again for the tools and the whole conversation below
 * it.
 */
export default function pushClockTurn({ messages, now = new Date() }: Params): HarnessMessage[] {
    const next = [...messages];

    pushUserTurn({
        transcript: next,
        content: `[Added by the app, not written by the user. Now: ${now.toUTCString()}.]`,
    });

    return next;
}
