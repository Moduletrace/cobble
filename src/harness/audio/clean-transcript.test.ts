import { describe, expect, test } from "bun:test";
import cleanTranscript from "./clean-transcript";

describe("cleanTranscript", () => {
    test("drops Fish Audio's speaker token and sound event", () => {
        expect(
            cleanTranscript({
                text: "<|speaker:0|> [the sound of the alarm] What's the latest on the U.S.-Iran war?",
            }),
        ).toBe("What's the latest on the U.S.-Iran war?");
    });

    test("keeps each speaker's line and closes the gaps markup left", () => {
        expect(
            cleanTranscript({
                text: "<|speaker:0|> Hello there [laughs] .\n<|speaker:1|>  Hi!",
            }),
        ).toBe("Hello there.\nHi!");
    });

    test("a recording with only sounds comes back empty", () => {
        expect(cleanTranscript({ text: "[music] [applause]" })).toBe("");
    });

    test("plain speech is left as it is", () => {
        expect(cleanTranscript({ text: "Send it to Sam (the designer), please." })).toBe(
            "Send it to Sam (the designer), please.",
        );
    });
});
