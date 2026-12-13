import { isCliProvider, type HarnessProviderKind } from "@/src/dict/harness-provider-dict";
import type { HarnessAdapter } from "../types";
import cli from "./cli";
import OpenAICompatibleAdapter from "./openai-compatible";

type Params = {
    kind: HarnessProviderKind;
};

/**
 * The adapter for a provider kind. HTTP presets share the same adapter.
 */
export default function grabHarnessAdapter({ kind }: Params): HarnessAdapter {
    return isCliProvider(kind) ? cli : OpenAICompatibleAdapter;
}
