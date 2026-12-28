import { isCliProvider } from "@/src/dict/harness-provider-dict";
import HarnessError from "../harness-error";
import grabHarnessAdapter from "../providers/grab-harness-adapter";
import resolveHarnessCandidates from "../resolve/resolve-harness-candidates";
import withCandidates from "../resolve/with-candidates";
import type { HarnessWireParams } from "@/src/dict/harness-parameter-dict";
import type {
    HarnessCandidate,
    HarnessChatResult,
    HarnessMessage,
    HarnessToolDefinition,
} from "../types";
import buildUsageCall from "../usage/build-usage-call";
import recordHarnessUsage from "../usage/record-harness-usage";
import grabHarnessSetting from "@/src/functions/backend/db/harness/grab-harness-setting";
import textSeesImages from "@/src/utils/text-sees-images";
import grabChatParams from "./grab-chat-params";
import flattenSentParams from "../usage/flatten-sent-params";
import type { HarnessCallLimits } from "../usage/types";
import prepareMessagesForModel from "./prepare-messages-for-model";
import stripThinkTags from "./strip-think-tags";
import recordHarnessFailure from "../usage/record-harness-failure";
import isVideoRejection from "../media/is-video-rejection";
import type readVideo from "../media/read-video";
import videoPartAccepted from "../media/video-part-accepted";
import videoRefusals from "../media/video-refusals";

export type GenerateTextParams = {
    messages: HarnessMessage[];
    tools?: HarnessToolDefinition[];
    /**
     * Resolved for the text harness when not given.
     */
    candidates?: HarnessCandidate[];
    /**
     * Tried first: the model the run already uses.
     */
    prefer_key?: string;
    max_tokens?: number;
    /**
     * The run's own bounds, kept with the call's usage
     * (`HarnessCallLimits`) so the answer says later which limit shaped it.
     */
    limits?: HarnessCallLimits;
    /**
     * Overrides the saved generation settings (media reading wants 0). Sent as
     * given: `prepareMessagesForModel` and `readImage` build their own call, and
     * anything passed here must already be keys the candidate advertises, since
     * this path does not filter them the way `grabChatParams` does.
     */
    params?: HarnessWireParams;
    signal?: AbortSignal;
    /**
     * Media readings shared across calls of one run.
     */
    media_cache?: Map<string, string>;
    /**
     * The bot the turn is for: its own models are used where it has them.
     */
    bot_id?: number | string;
    /**
     * The workspace the call is in: its models apply to the bots with none of their own.
     */
    workspace_id?: number | string | null;
    /**
     * Test seam: how videos are read for a model that can't take them
     * natively (or rejected them). Defaults to the reading cascade.
     */
    read_video?: typeof readVideo;
    /**
     * Said while a long part of the call runs (a video sent to the
     * model, one being read instead, media being read): uploading a
     * video and having it watched can take minutes with nothing else
     * to show. Best effort.
     */
    on_progress?: (text: string) => Promise<void> | void;
};

export type GenerateTextResult = HarnessChatResult & {
    candidate: HarnessCandidate;
};

/**
 * One turn as `withCandidates` carries it: the answer the provider gave,
 * with the reasoning tags stripped and an empty answer turned into null.
 */
type ChatAnswer = Omit<HarnessChatResult, "text"> & {
    text: string | null;
    /**
     * The generation settings sent to this candidate, for its usage row.
     */
    sent_params?: HarnessWireParams;
};

/**
 * One model turn on the text harness, falling back across its models.
 * Media the model can't take (or images, unless the text setting lets it
 * read them itself) is read by the helper harnesses first.
 * Reasoning tags are stripped from the answer.
 */
export default async function generateText({
    messages,
    tools,
    candidates,
    prefer_key,
    max_tokens,
    limits,
    params,
    signal = new AbortController().signal,
    media_cache = new Map(),
    bot_id,
    workspace_id,
    read_video,
    on_progress,
}: GenerateTextParams): Promise<GenerateTextResult> {
    const resolved =
        candidates ||
        (await resolveHarnessCandidates({ harness: "text", bot_id, workspace_id }));
    const saved_params = params
        ? undefined
        : await grabChatParams({ harness: "text", bot_id, workspace_id });
    const sees_images = textSeesImages({
        options: (await grabHarnessSetting({ harness: "text", bot_id, workspace_id })).options,
    });

    /**
     * The messages as the last candidate tried was sent them (media read
     * for it, notes added): by `on_success`, the one that answered.
     */
    let sent_messages = messages;

    const { result, candidate } = await withCandidates<ChatAnswer>({
        harness: "text",
        candidates: resolved,
        prefer_key,
        on_success: async ({ candidate: answered, result: answer, failed, resting }): Promise<void> =>
            await recordHarnessUsage({
                context: { messages: sent_messages, tools },
                call: buildUsageCall({
                    harness: "text",
                    candidate: answered,
                    usage: answer.usage,
                    failed,
                    resting,
                    settings: {
                        ...(saved_params ? { settings_source: saved_params.source } : {}),
                        params: flattenSentParams({ params: answer.sent_params }),
                        ...(max_tokens && !isCliProvider(answered.provider.kind) ? { max_tokens } : {}),
                        ...(answer.duration_ms !== undefined ? { duration_ms: answer.duration_ms, queue_ms: answer.queue_ms, retries: answer.retries } : {}),
                        ...(limits ? { limits } : {}),
                    },
                }),
            }),
        run: async (candidate) => {
            const sent_params = isCliProvider(candidate.provider.kind) ? undefined : params || saved_params?.paramsFor(candidate.model);
            const chat = async ({ read_videos }: { read_videos: boolean }) => {
                sent_messages = await prepareMessagesForModel({
                    messages,
                    model: candidate.model,
                    provider: candidate.provider,
                    sees_images,
                    read_videos,
                    cache: media_cache,
                    signal,
                    bot_id,
                    workspace_id,
                    read_video,
                    on_progress,
                });

                return await grabHarnessAdapter({
                    kind: candidate.provider.kind,
                }).chat({
                    candidate,
                    messages: sent_messages,
                    tools,
                    max_tokens,
                    params: sent_params,
                    signal,
                });
            };

            let answer;

            /**
             * The provider refused a native video for this candidate
             * before: the transcript resends the upload on every turn, so
             * the call would fail the same way each time. The video is read
             * instead, and nothing is said about it.
             */
            const refused = videoRefusals.get({ key: candidate.key });

            try {
                /**
                 * Only a video in the latest user message is announced: the
                 * transcript resends an old upload on every turn, and saying
                 * it is being sent again reads as new work.
                 */
                if (!refused && hasNewVideo({ candidate, messages })) {
                    await Promise.resolve(
                        on_progress?.("Sending the video to the provider..."),
                    ).catch(() => {});
                }

                answer = await chat({ read_videos: refused });
            } catch (error) {
                /**
                 * The catalog said this model takes video, but its provider
                 * refused the video part (OpenRouter routes by modality:
                 * a provider that doesn't serve this model with video
                 * input drops out, and the call 404s before inference).
                 * Keep the model - defer only the video to the reading
                 * cascade, like images are read for a model that can't
                 * see them - instead of benching the candidate and
                 * switching the whole reply to a fallback model.
                 */
                if (refused || !isVideoRejection(error) || !hasNativeVideo({ candidate, messages })) throw error;

                /**
                 * The rejected call is still a failed call: recorded here
                 * because catching it would otherwise hide it from the
                 * message's details. The candidate is not benched - the
                 * model works fine without the video in it.
                 */
                if (error instanceof HarnessError) {
                    await recordHarnessFailure({ harness: "text", candidate, error });
                }

                /**
                 * Announced for the video the user just sent, and for that
                 * one only: the transcript resends an old upload on every
                 * turn, so the same refusal happened again on a message
                 * that had nothing to do with the video, and saying it
                 * there reads as new work.
                 */
                if (hasNewVideo({ candidate, messages })) {
                    await Promise.resolve(
                        on_progress?.("That provider can't take the video, so it is being read another way..."),
                    ).catch(() => {});
                }

                /**
                 * Remembered, so the next turn reads the video instead of
                 * paying for the same refused call again.
                 */
                videoRefusals.set({ key: candidate.key });

                answer = await chat({ read_videos: true });
            }

            const stripped = answer.text
                ? stripThinkTags({ text: answer.text })
                : { text: "", reasoning: null };

            if (!stripped.text && !answer.tool_calls.length) {
                /**
                 * Named for what happened: a thinking model whose content came
                 * back empty or all inline tags reaches here, and "an empty
                 * answer" sent a bot to explain a model it had just been
                 * charged for (job 699 attempt 1).
                 */
                throw new HarnessError({
                    message: answer.reasoning || stripped.reasoning
                        ? `The model answered with only its thinking: no message and no tool call.`
                        : `The model returned an empty answer.`,
                    retryable: true,
                    candidate_key: candidate.key,
                });
            }

            /**
             * Reasoning is kept only for the debug view: what the model
             * wrote inline wins over a provider's own field, since models
             * that write tags rarely send both.
             */
            const reasoning = stripped.reasoning || answer.reasoning || null;

            return { ...answer, text: stripped.text || null, reasoning, sent_params };
        },
    });

    return { ...result, candidate };
}

/**
 * Whether the candidate was actually sent a native video part: its
 * catalog row takes video and the messages carry one. Without this the
 * retry would re-read a transcript that has no video to defer.
 */
function hasNativeVideo({
    candidate,
    messages,
}: {
    candidate: HarnessCandidate;
    messages: HarnessMessage[];
}) {
    if (!candidate.model.input_modalities.includes("video")) return false;
    if (!videoPartAccepted({ provider: candidate.provider })) return false;

    return messages.some(
        (message) =>
            message.role == "user" &&
            typeof message.content != "string" &&
            message.content.some((part) => part.type == "video"),
    );
}

/**
 * Whether a user message since the last assistant turn carries a video
 * (freshly sent this turn, as opposed to an older upload the transcript
 * resends on follow-up turns or later steps of a tool loop).
 */
function hasNewVideo({
    candidate,
    messages,
}: {
    candidate: HarnessCandidate;
    messages: HarnessMessage[];
}) {
    if (!hasNativeVideo({ candidate, messages })) return false;

    const last_assistant = messages.reduce(
        (last, message, index) => (message.role == "assistant" ? index : last),
        -1,
    );

    return messages.some(
        (message, index) =>
            index > last_assistant &&
            message.role == "user" &&
            typeof message.content != "string" &&
            message.content.some((part) => part.type == "video"),
    );
}
