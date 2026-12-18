import { ProviderIcon } from "@/src/components/general/provider-icon";
import { lazy, Suspense, useContext, useEffect, useState } from "react";
import useOpenOnCommand from "@/src/hooks/use-open-on-command";
import Modal from "@moduletrace/twui/elements/Modal";
import H2 from "@moduletrace/twui/layout/H2";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import Loading from "@moduletrace/twui/elements/Loading";
import { CpuAi } from "lucide-react";
import { AppContext } from "@/src/pages/__root";
import type { BUN_SQLITE_COBBLE_WORKSPACES } from "@/db/types/db";
import type { BotWithLastMessage, HarnessOverview } from "@/src/types";
import canManageCrew from "@/src/utils/rbac/can-manage-crew";
import isPassThroughUser from "@/src/utils/rbac/is-pass-through-user";
import HeaderIconButton from "@/src/components/general/header-icon-button";
import HeaderMenuItem from "./header-menu-item";
import HeaderMetaItem from "./header-meta-item";
import { twMerge } from "tailwind-merge";
import useHarnessOverview from "../(hooks)/use-harness-overview";
import Center from "@moduletrace/twui/layout/Center";

const BotHarnessForm = lazy(
    () => import("@/src/pages/admin/settings/(partials)/bot-harness-form"),
);

type Props = {
    bot: BotWithLastMessage;
    /**
     * The workspace the conversation is in: the modal edits its models.
     */
    workspace?: BUN_SQLITE_COBBLE_WORKSPACES | null;
    /**
     * A row in the conversation header's menu instead of an icon beside it.
     */
    menu?: boolean;
    /**
     * The text model the bot runs on, on its menu row.
     */
    menu_hint?: string | null;
    /**
     * A menu row closing the menu as it opens the modal.
     */
    on_open?: () => void;
    /**
     * The model line under the bot's name in the conversation header (its
     * text) instead of an icon: clicking it opens the modal.
     */
    meta_text?: string;
    provider_kind?: string;
    onSaved: (harnesses: HarnessOverview[]) => void;
    /** The composer command that opens this modal (`/models`). */
    command?: string;
};

/**
 * The header's model icon (or its menu row, or the model line under the
 * bot's name): opens every model the bot uses
 * (text, media reading, transcription, speech, images) in the Models
 * settings form. On the coordinator that form is the defaults, for super
 * admins only; a worker's (or a workspace's) models are for super admins
 * and admins. Everyone else gets it disabled, its title saying why.
 *
 * The models load when the pointer or focus reaches it, or it opens
 * (`useHarnessOverview`), shown at once from the last time when this device
 * has them.
 */
export default function BotModelsModal({
    bot,
    workspace,
    menu,
    menu_hint,
    on_open,
    meta_text,
    provider_kind,
    onSaved,
    command,
}: Props) {
    const { pageProps } = useContext(AppContext);
    const [open, setOpen] = useState(false);

    useOpenOnCommand({ command, on_fire: () => setOpen(true) });
    /**
     * The pointer or focus reached the icon: start loading before the click.
     */
    const [warm, setWarm] = useState(false);
    /**
     * The form has edits that a background refresh must not replace.
     */
    const [dirty, setDirty] = useState(false);
    /**
     * The key the form remounts on. It only moves while the form is clean,
     * so a fetch that lands mid-edit leaves the edits alone.
     */
    const [form_key, setFormKey] = useState(0);

    const in_workspace = Boolean(workspace?.id);
    /**
     * The coordinator has no models of its own: outside a workspace the
     * modal edits the defaults, inside one the workspace's.
     */
    const edits_defaults = bot.kind == "coordinator" && !in_workspace;
    const edits_workspace = bot.kind == "coordinator" && in_workspace;
    const can_edit = edits_defaults
        ? isPassThroughUser({ user_types: pageProps?.user_types })
        : canManageCrew({ user_types: pageProps?.user_types });
    const name = bot.name || "This bot";

    const { harnesses, error, version, setHarnesses } = useHarnessOverview({
        user_id: Number(pageProps?.user?.id || 0),
        bot_id: Number(bot.id),
        workspace_id: workspace?.id || null,
        enabled: (open || warm) && can_edit,
        open,
    });

    useEffect(() => {
        if (!dirty) setFormKey(version);
    }, [dirty, version]);

    useEffect(() => {
        if (!open) setDirty(false);
        else on_open?.();
    }, [open]);

    if (!bot.id) return null;

    const title = can_edit
        ? edits_workspace
            ? `Change ${workspace?.name || "the workspace"}'s models`
            : edits_defaults
              ? "Change the default models"
              : `Change ${name}'s models`
        : edits_defaults
          ? `${name} uses the default models. A super admin can change them in Settings, under Models.`
          : edits_workspace
            ? `An admin can change the models in ${workspace?.name || "this workspace"}.`
            : `An admin can change the models ${name} uses.`;

    const target = meta_text ? (
        <HeaderMetaItem
            icon={provider_kind ? undefined : CpuAi}
            image={
                provider_kind && <ProviderIcon kind={provider_kind} compact />
            }
            label="Model"
            text={meta_text}
            title={can_edit ? title : `Model: ${meta_text}. ${title}`}
            button={can_edit}
        />
    ) : menu ? (
        <HeaderMenuItem
            icon={CpuAi}
            title="Models"
            hint={menu_hint}
            description={title}
            disabled={!can_edit}
        />
    ) : (
        <HeaderIconButton icon={CpuAi} title={title} disabled={!can_edit} />
    );

    if (!can_edit) return target;

    return (
        <Modal
            target={target}
            targetWrapperProps={{
                className: twMerge(
                    !menu && !meta_text && "shrink-0",
                    menu && "w-full",
                    meta_text && "min-w-0 grow overflow-hidden",
                ),
                onPointerEnter: () => setWarm(true),
                onFocus: () => setWarm(true),
            }}
            open={open}
            setOpen={setOpen}
            className="max-w-3xl bg-paper px-6 pt-6 pb-0"
        >
            <Stack className="w-full gap-1! items-stretch pb-2">
                <H2 className="text-lg! leading-6! tracking-normal! font-bold text-ink">
                    {edits_workspace
                        ? `Models in ${workspace?.name || "this workspace"}`
                        : edits_defaults
                          ? "Default models"
                          : `${name}'s models`}
                </H2>
                <Span className="text-[13px] leading-[18px] text-ink-secondary">
                    {edits_workspace
                        ? `Every bot working in ${workspace?.name || "this workspace"} without models of its own uses these, the coordinator too. A bot's own models, set in its models here, win.`
                        : edits_defaults
                          ? `${name} and every bot left on the default use these. The text model chats, plans and drives computers; the others read media, transcribe, speak and make images for it. Providers are in Settings, under Models.`
                          : in_workspace
                            ? `${name} inherits ${workspace?.name || "this workspace"}'s models here until you pick its own, and its own win wherever it works. The text model chats, plans and drives computers; the others read media, transcribe, speak and make images for it.`
                            : `${name} uses the default models unless you pick its own. The text model chats, plans and drives computers; the others read media, transcribe, speak and make images for it.`}
                </Span>
            </Stack>
            {harnesses?.length ? (
                <Suspense
                    fallback={
                        <Center className="w-full p-10">
                            <Loading />
                        </Center>
                    }
                >
                    <BotHarnessForm
                        key={form_key}
                        bot={bot}
                        workspace_id={workspace?.id || null}
                        harnesses={harnesses}
                        onDirtyChange={setDirty}
                        onSaved={(fresh) => {
                            setHarnesses(fresh);
                            onSaved(fresh);
                        }}
                    />
                </Suspense>
            ) : error ? (
                <Span className="py-6 text-[13px] leading-[18px] text-ink-secondary">
                    {error}
                </Span>
            ) : (
                <Center className="w-full p-10">
                    <Loading />
                </Center>
            )}
        </Modal>
    );
}
