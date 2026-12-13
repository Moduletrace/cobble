import type { HarnessAdapter } from "../../types";
import HarnessError from "../../harness-error";
import { kind } from "@/packages/cli-provider-protocol";
import { chat, cliModels } from "./client";

async function unsupported(): Promise<never> {
    throw new HarnessError({ message: "CLI providers support text only." });
}

const adapter: HarnessAdapter = {
    chat, listModels: ({ provider }) => cliModels(kind.parse(provider.kind), true, provider.cli_account),
    transcribe: unsupported, speak: unsupported, generateImage: unsupported, generateVideo: unsupported, embed: unsupported,
};
export default adapter;
