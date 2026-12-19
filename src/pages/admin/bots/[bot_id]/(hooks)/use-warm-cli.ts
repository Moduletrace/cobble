import { useEffect } from "react";
import fetchApi from "@moduletrace/twui/utils/fetch/fetchApi";
import { isCliProvider } from "@/src/dict/harness-provider-dict";
import type { BotTextModel } from "@/src/types";

type Params = { bot_id?: number; workspace_id: number | null; model: BotTextModel | null };

export default function useWarmCli({ bot_id, workspace_id, model }: Params) {
    useEffect(() => {
        if (!bot_id || !isCliProvider(model?.provider_kind)) return;
        const warm = () => {
            if (document.visibilityState !== "visible") return;
            void fetchApi("/api/admin/bots/warm-cli", {
                method: "POST", body: { bot_id, workspace_id },
            }).catch(() => {});
        };
        warm();
        const timer = setInterval(warm, 45000);
        document.addEventListener("visibilitychange", warm);
        return () => {
            clearInterval(timer);
            document.removeEventListener("visibilitychange", warm);
        };
    }, [bot_id, workspace_id, model]);
}
