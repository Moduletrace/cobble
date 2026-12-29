import { useContext, useState } from "react";
import Button from "@moduletrace/twui/layout/Button";
import { List, Pause, Play, Webhook } from "lucide-react";
import HookDetailModal from "@/src/components/general/hook-detail-modal";
import postAdminApi from "@/src/layouts/bots/(functions)/post-admin-api";
import { AppContext } from "@/src/pages/__root";
import canManageCrew from "@/src/utils/rbac/can-manage-crew";
import type { BotHookWithNames } from "@/src/types";
import useSessionAnchor from "../(hooks)/use-session-anchor";
import SessionAnchorBar from "./session-anchor-bar";

type Props = {
    hook_id: number;
};

/**
 * Pinned above a hook's thread: the hook, whether it is on, and Pause or
 * Resume and its calls without leaving the chat.
 */
export default function SessionHookBar({ hook_id }: Props) {
    const { pageProps } = useContext(AppContext);
    const [opened, setOpened] = useState(false);
    const { row, setRow, busy, problem, act } = useSessionAnchor<BotHookWithNames>({
        path: "hooks/get-hook",
        query: "hook_id",
        id: hook_id,
    });

    if (!row) return null;

    const title = row.title || `Hook ${row.id}`;
    const runs = Number(row.run_count || 0);
    const subtitle = problem || `${runs} run${runs == 1 ? "" : "s"}${row.silent ? " · runs silently" : ""}`;

    return (
        <>
            <SessionAnchorBar
                icon={<Webhook size={14} aria-hidden />}
                title={title}
                onOpen={() => setOpened(true)}
                status={row.enabled ? undefined : "Paused"}
                tone="warning"
                subtitle={subtitle}
            >
                <Button
                    type="button"
                    size="small"
                    variant="outlined"
                    color="gray"
                    disabled={busy}
                    title={row.enabled ? `Pause ${title}` : `Resume ${title}`}
                    beforeIcon={row.enabled ? <Pause size={14} aria-hidden /> : <Play size={14} aria-hidden />}
                    onClick={() =>
                        act({
                            save: () =>
                                postAdminApi<BotHookWithNames>({
                                    path: "hooks/update-hook",
                                    body: { hook_id: row.id, enabled: !row.enabled },
                                }),
                        }).catch(() => {})
                    }
                >
                    {row.enabled ? "Pause" : "Resume"}
                </Button>
                <Button
                    type="button"
                    size="small"
                    variant="ghost"
                    color="gray"
                    title={`Open ${title}: its calls and what its runs answered`}
                    beforeIcon={<List size={14} aria-hidden />}
                    onClick={() => setOpened(true)}
                >
                    Calls
                </Button>
            </SessionAnchorBar>
            <HookDetailModal
                hook={opened ? row : null}
                can_manage={canManageCrew({ user_types: pageProps?.user_types })}
                onClose={() => setOpened(false)}
                onEdit={() => setOpened(false)}
                onRestarted={({ hook }) => setRow(hook)}
            />
        </>
    );
}
