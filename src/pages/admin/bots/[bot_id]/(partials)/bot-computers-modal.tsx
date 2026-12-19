import { useContext, useEffect, useState } from "react";
import useOpenOnCommand from "@/src/hooks/use-open-on-command";
import Modal from "@moduletrace/twui/elements/Modal";
import H2 from "@moduletrace/twui/layout/H2";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import computerIcon from "@/src/utils/computer-icon";
import { AppContext } from "@/src/pages/__root";
import canManageCrew from "@/src/utils/rbac/can-manage-crew";
import isReadOnlyUser from "@/src/utils/rbac/is-read-only-user";
import type { BotWithLastMessage } from "@/src/types";
import { BotComputersContext } from "../(data)/bot-computers-context";
import BotComputerPicker from "./bot-computer-picker";
import BotComputerList from "./bot-computer-list";
import HeaderIconButton from "@/src/components/general/header-icon-button";
import HeaderMenuItem from "./header-menu-item";
import HeaderMetaItem from "./header-meta-item";
import { twMerge } from "tailwind-merge";

type Props = {
    bot: BotWithLastMessage;
    /**
     * In a workspace the bot uses the workspace's computers, and a switch
     * changes the workspace's default for every bot there.
     */
    workspace_name?: string | null;
    /**
     * A row in the conversation header's menu instead of an icon beside it.
     */
    menu?: boolean;
    /**
     * The computer the bot is on, on its menu row.
     */
    menu_hint?: string | null;
    /**
     * A menu row closing the menu as it opens the modal.
     */
    on_open?: () => void;
    /**
     * The computer line under the bot's name in the conversation header
     * (its text) instead of an icon: clicking it opens the modal.
     */
    meta_text?: string;
    /** The composer command that opens this modal (`/computers`). */
    command?: string;
};

/**
 * The conversation's computers. Crew managers can also change the bot's
 * direct grants here, or the shared list in a workspace conversation.
 */
export default function BotComputersModal({
    bot,
    workspace_name,
    menu,
    menu_hint,
    on_open,
    meta_text,
    command,
}: Props) {
    const { pageProps } = useContext(AppContext);
    const { computers, changing, error } = useContext(BotComputersContext);
    const [open, setOpen] = useState(false);

    useOpenOnCommand({ command, on_fire: () => setOpen(true) });

    const current = computers[0];

    useEffect(() => {
        if (open) on_open?.();
    }, [open]);

    const user_types = pageProps?.user_types;
    const may_write = !isReadOnlyUser({ user_types });
    const manager = may_write && canManageCrew({ user_types });
    const manage = manager && workspace_name
        ? "workspace"
        : manager && bot.kind != "coordinator"
          ? "bot"
          : undefined;
    const can_switch = may_write && (!workspace_name || manager) && computers.length > 1;

    if (!current?.id && !manage) return null;

    const name = bot.name || "This bot";
    const owner = workspace_name || name;
    const Icon = computerIcon({ connection: current?.connection });
    const title = manage
        ? `Manage ${owner}'s computers`
        : can_switch
          ? `Switch ${name}'s computer`
          : `About ${name}'s computer`;

    return (
        <Modal
            target={
                meta_text ? (
                    <HeaderMetaItem
                        icon={Icon}
                        label="Computer"
                        text={meta_text}
                        title={title}
                        button
                    />
                ) : menu ? (
                    <HeaderMenuItem
                        icon={Icon}
                        title="Computer"
                        hint={
                            menu_hint ||
                            current?.name ||
                            (current ? `Computer ${current.id}` : "Add computer")
                        }
                        description={title}
                        loading={Boolean(changing)}
                    />
                ) : (
                    <HeaderIconButton
                        icon={Icon}
                        title={title}
                        loading={Boolean(changing)}
                    />
                )
            }
            targetWrapperProps={{
                className: twMerge(
                    !menu && !meta_text && "shrink-0",
                    menu && "w-full",
                    meta_text && "min-w-0 grow overflow-hidden",
                ),
            }}
            open={open}
            setOpen={setOpen}
            className="max-w-lg! gap-2! bg-paper p-6"
        >
            <Stack className="w-full gap-1! items-stretch">
                <H2 className="text-lg! leading-6! tracking-normal! font-bold text-ink">
                    {`${owner}'s computers`}
                </H2>
                <Span className="text-[13px] leading-[18px] text-ink-secondary">
                    {workspace_name
                        ? `All bots in ${workspace_name} share these computers.`
                        : bot.kind == "coordinator"
                          ? "The coordinator can use every computer."
                          : `${name} can use computers assigned directly or through a workspace.`}
                    {current ? " Tasks run on the checked computer by default." : null}
                </Span>
            </Stack>
            <BotComputerList
                name={owner}
                can_switch={can_switch}
                manage={manage}
                onOpen={() => setOpen(false)}
            />
            {open && manage ? <BotComputerPicker workspace_name={workspace_name} /> : null}
            {error ? (
                <Span role="alert" className="mt-3 text-[13px] leading-[18px] text-ink-secondary">
                    {error}
                </Span>
            ) : null}
        </Modal>
    );
}
