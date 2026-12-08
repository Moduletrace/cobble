import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import { ChevronRight } from "lucide-react";
import type { MessageDetailsCall } from "@/src/types";
import describeCallSettings from "@/src/utils/describe-call-settings";
import formatDuration from "@/src/utils/format-duration";
import formatTokens from "@/src/utils/format-tokens";
import costLabel from "@/src/utils/cost-label";
import harnessLabel from "../(utils)/harness-label";
import MessageActionButton from "./message-action-button";
import { twMerge } from "tailwind-merge";

type Props = {
    call: MessageDetailsCall;
    index: number;
    /**
     * When the first call was made, so each one reads as an offset from it.
     */
    first_at: number;
    /**
     * Opens the call's own modal: its settings and what its turn did.
     */
    onOpen: () => void;
    /**
     * Whether the run's trace kept the turn this call was.
     */
    traced: boolean;
};

/**
 * One model call in the order it was made: its number, when it came after
 * the first, which model and what for, and its tokens and cost. A model
 * that answered after others failed is marked; the hover lists the
 * call's settings, and the chevron opens the call with what its turn did.
 */
export default function MessageDetailsCallRow({
    call,
    index,
    first_at,
    onOpen,
    traced,
}: Props) {
    const offset =
        call.created_at > first_at
            ? `+${formatDuration({ ms: call.created_at - first_at })}`
            : "start";
    const model = call.model_name || call.model_slug || "Unknown model";
    const settings = call.settings
        ? describeCallSettings({
              settings: call.settings,
              harness: call.harness,
          })
              .map(({ label, value }) => `${label}: ${value}`)
              .join("\n")
        : "";
    const fell_back = Boolean(call.settings?.fell_back_from?.length);

    return (
        <Row
            title={
                traced
                    ? `Open call #${index + 1} and what its turn did`
                    : `Open call #${index + 1}`
            }
            // aria_label={`Open call #${index + 1}`}
            className={twMerge(
                "w-full py-1 gap-3! flex-nowrap items-center border-0 border-b border-solid border-hairline last:border-b-0",
                "cursor-pointer hover:bg-slate-100 dark:hover:bg-white/5",
            )}
            onClick={onOpen}
        >
            <Span className="w-8 shrink-0 text-[11px] leading-4 text-ink-secondary tabular-nums">{`#${index + 1}`}</Span>
            <Span className="w-14 shrink-0 text-[11px] leading-4 text-ink-secondary tabular-nums">
                {offset}
            </Span>
            <Span
                className="grow min-w-0 text-[12px] leading-4 text-ink truncate"
                title={[
                    `${model}${call.model_slug ? ` (${call.model_slug})` : ""}, ${harnessLabel({ harness: call.harness })}`,
                    settings,
                ]
                    .filter(Boolean)
                    .join("\n")}
            >
                {fell_back ? `${model} (fallback)` : model}
            </Span>
            <Span
                className="shrink-0 text-[12px] leading-4 text-ink-secondary tabular-nums"
                title={`${call.prompt_tokens.toLocaleString()} in${call.cached_tokens ? ` (${call.cached_tokens.toLocaleString()} cached)` : ""}, ${call.completion_tokens.toLocaleString()} out · ${costLabel({ cost: call.cost })}`}
            >
                {`${formatTokens({ tokens: call.prompt_tokens })} / ${formatTokens({ tokens: call.completion_tokens })}`}
            </Span>

            <ChevronRight size={14} aria-hidden />
        </Row>
    );
}
