import Button from "@moduletrace/twui/layout/Button";
import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import Tag from "@moduletrace/twui/elements/Tag";
import { Route, X } from "lucide-react";
import IconTile from "@/src/components/general/icon-tile";
import type { BotConnectorRouterEntry } from "@/src/types";
import ComposerRouterAppRow from "./composer-router-app-row";

type Props = {
    entry: BotConnectorRouterEntry;
    /**
     * Takes this user's own attachment off the bot. Not given for a
     * workspace's or the install's.
     */
    onRemove?: () => void;
};

/**
 * One router in the composer's tools modal: its name, its connection, where
 * it comes from and a way to take it off the bot, then each app it brings
 * as a row of its own (the tools button draws their logos, so the list must
 * name them too).
 */
export default function ComposerRouterRow({ entry, onRemove }: Props) {
    const { router } = entry;
    const via = entry.via == "global" ? "Every bot" : entry.via == "workspace" ? "From this workspace" : "Only you";
    const count = `${router.apps.length} ${router.apps.length == 1 ? "app" : "apps"}`;

    return (
        <Stack className="w-full gap-0! items-stretch pb-1 border-0 border-b border-solid border-hairline last:border-b-0">
            <Row className="w-full gap-2.5! flex-nowrap items-center px-3 py-2">
                <IconTile Icon={Route} />
                <Stack className="grow min-w-0 gap-0.5!">
                    <Row className="w-full gap-1.5! flex-nowrap items-center min-w-0">
                        <Span title={router.description} className="text-sm leading-5 truncate text-ink">
                            {router.name}
                        </Span>
                        {entry.connection_name ? (
                            <Tag color="success" className="shrink-0">
                                {entry.connection_name}
                            </Tag>
                        ) : null}
                        <Tag variant="outlined" color="gray" className="shrink-0">
                            Router
                        </Tag>
                    </Row>
                    <Span className="text-xs leading-4 truncate w-full text-ink-secondary">
                        {`${via} · ${count}, reached through the router's search`}
                    </Span>
                </Stack>
                {onRemove ? (
                    <Button
                        title={`Remove ${router.name}`}
                        aria-label={`Remove ${router.name}`}
                        type="button"
                        variant="ghost"
                        color="gray"
                        size="small"
                        className="shrink-0 p-1!"
                        onClick={onRemove}
                    >
                        <X size={14} aria-hidden />
                    </Button>
                ) : null}
            </Row>
            {router.apps.map((app) => (
                <ComposerRouterAppRow key={app.id} app={app} />
            ))}
        </Stack>
    );
}
