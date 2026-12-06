/**
 * A speech model's markup, never words anyone said: special tokens such as
 * Fish Audio's `<|speaker:0|>`, and the sound events in square brackets that
 * Fish Audio and ElevenLabs write beside the speech (`[the sound of the
 * alarm]`, `[laughs]`). Speech never comes out bracketed, so the brackets
 * are the model's annotations.
 */
const SpecialToken = /<\|[^|>]*\|>/g;
const SoundEvent = /\[[^\]\n]*\]/g;

/**
 * The words alone, for the composer and for a bot reading a recording:
 * markup removed, the spaces it left behind closed up, line breaks between
 * speakers kept. A recording with no speech in it comes back empty.
 */
export default function cleanTranscript({ text }: { text: string }) {
    return text
        .replace(SpecialToken, " ")
        .replace(SoundEvent, " ")
        .split("\n")
        .map((line) => line.replace(/[ \t]+/g, " ").replace(/ ([.,!?;:])/g, "$1").trim())
        .filter(Boolean)
        .join("\n");
}
