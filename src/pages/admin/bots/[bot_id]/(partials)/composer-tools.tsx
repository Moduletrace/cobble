import { useContext, useEffect, useState } from "react";
import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import useExtensions from "@/src/hooks/use-extensions";
import type {
    BotExtensionsPayload,
    BotWithLastMessage,
    ConnectorAppIcon,
} from "@/src/types";
import { BotComputersContext } from "../(data)/bot-computers-context";
import {
    composerKnowledgebasesCopy,
    composerToolsCopy,
} from "../(data)/composer-extensions-copy";
import ComposerBrowserButton from "./composer-browser-button";
import ComposerComputerButton from "./composer-computer-button";
import ComposerMoreMenu from "./composer-more-menu";
import ComposerPlanButton from "./composer-plan-button";
import ComposerToolsModal from "./composer-tools-modal";

type Props = {
    bot: BotWithLastMessage;
    workspace_id?: number | null;
    initial?: BotExtensionsPayload | null;
    /**
     * Whether the user has a browser of their own; without one there is
     * nothing to pick, so the Browser button stays away.
     */
    has_browsers?: boolean;
    /**
     * Whether the next message goes in Plan mode, and the way to turn it
     * off from here.
     */
    plan_mode?: boolean;
    on_toggle_plan_mode?: () => void;
};

/**
 * Under the composer: Plan mode (always there, since it changes what the
 * bot may touch), one button counting the MCP servers, tools and skills the
 * bot can use here, one beside it counting the knowledgebases it searches
 * (each opens in a modal, so ten of them don't fill the composer), then the
 * user's browsers here (only once they've added one) and the computer it's
 * on, opening it in the viewer. On a phone only Plan and the tools keep a
 * button; the rest open from a three-dot menu (`ComposerMoreMenu`).
 */
export default function ComposerTools({
    bot,
    workspace_id,
    initial,
    has_browsers,
    plan_mode,
    on_toggle_plan_mode,
}: Props) {
    const bot_name = bot.name || "this bot";
    const extensions = useExtensions({
        owner: { bot_id: bot.id || 0, workspace_id },
        owner_name: bot_name,
        initial,
    });

    const { computers, openComputer } = useContext(BotComputersContext);
    const computer = computers[0];

    const [tools_open, set_tools_open] = useState(false);
    const [knowledge_open, set_knowledge_open] = useState(false);
    const [browsers_open, set_browsers_open] = useState(false);

    const is_knowledge = (item: { kind: string }) =>
        item.kind == "knowledgebase";
    const tools = {
        attached: extensions.attached.filter((item) => !is_knowledge(item)),
        addable: extensions.addable.filter((item) => !is_knowledge(item)),
    };
    const knowledge = {
        attached: extensions.attached.filter(is_knowledge),
        addable: extensions.addable.filter(is_knowledge),
    };

    const [connector_count, set_connector_count] = useState(
        Number(initial?.connector_count || 0),
    );
    const [connector_apps, set_connector_apps] = useState<ConnectorAppIcon[]>(
        initial?.connector_apps || [],
    );

    useEffect(() => {
        set_connector_count(Number(initial?.connector_count || 0));
    }, [initial?.connector_count]);

    useEffect(() => {
        set_connector_apps(initial?.connector_apps || []);
    }, [initial?.connector_apps]);

    const has_tools = Boolean(
        tools.attached.length ||
        connector_count ||
        (extensions.can_manage && tools.addable.length),
    );
    const has_knowledge = Boolean(
        knowledge.attached.length ||
        (extensions.can_manage && knowledge.addable.length),
    );

    return (
        <Row className="w-full max-w-container mx-auto gap-1.5! items-center px-3 md:px-6 pb-3 -mt-3">
            {on_toggle_plan_mode ? (
                <ComposerPlanButton
                    plan_mode={Boolean(plan_mode)}
                    onToggle={on_toggle_plan_mode}
                />
            ) : null}

            {has_tools ? (
                <ComposerToolsModal
                    bot_name={bot_name}
                    copy={composerToolsCopy({ bot_name })}
                    attached={tools.attached}
                    addable={tools.addable}
                    can_manage={extensions.can_manage}
                    busy={extensions.busy}
                    onAdd={extensions.add}
                    onRemove={extensions.remove}
                    connectors={{ bot_id: bot.id || 0, workspace_id }}
                    connector_count={connector_count}
                    onConnectorCount={set_connector_count}
                    connector_apps={connector_apps}
                    onConnectorApps={set_connector_apps}
                    open={tools_open}
                    setOpen={set_tools_open}
                />
            ) : null}

            {has_knowledge ? (
                <ComposerToolsModal
                    bot_name={bot_name}
                    copy={composerKnowledgebasesCopy({ bot_name })}
                    attached={knowledge.attached}
                    addable={knowledge.addable}
                    can_manage={extensions.can_manage}
                    busy={extensions.busy}
                    onAdd={extensions.add}
                    onRemove={extensions.remove}
                    open={knowledge_open}
                    setOpen={set_knowledge_open}
                    trigger_className="hidden md:block"
                />
            ) : null}

            {has_browsers ? (
                <ComposerBrowserButton
                    bot_id={bot.id || 0}
                    bot_name={bot_name}
                    workspace_id={workspace_id}
                    open={browsers_open}
                    setOpen={set_browsers_open}
                    trigger_className="hidden md:block"
                />
            ) : null}

            <ComposerComputerButton className="hidden md:flex" />

            <ComposerMoreMenu
                knowledge_count={knowledge.attached.length}
                computer={computer}
                onKnowledge={
                    has_knowledge ? () => set_knowledge_open(true) : undefined
                }
                onBrowsers={
                    has_browsers ? () => set_browsers_open(true) : undefined
                }
                onComputer={
                    computer?.id
                        ? () => openComputer({ computer_id: computer.id || 0 })
                        : undefined
                }
            />

            {extensions.status?.error ? (
                <Span
                    role="alert"
                    className="text-[12px] leading-4 text-ink-secondary"
                >
                    {extensions.status.msg}
                </Span>
            ) : null}
        </Row>
    );
}
