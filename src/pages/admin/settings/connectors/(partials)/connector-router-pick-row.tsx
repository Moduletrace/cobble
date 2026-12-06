import Button from "@moduletrace/twui/layout/Button";
import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import { Pencil, X } from "lucide-react";
import type { ConnectorRouterApp } from "@/src/types";
import type { RouterPick } from "@/src/utils/router-pick-options";
import ConnectorLogo from "./connector-logo";

type Props = {
    pick: RouterPick;
    /**
     * The app it names, from the form's catalog; missing only for an app
     * that no longer exists.
     */
    app?: ConnectorRouterApp;
    onEdit: () => void;
    onRemove: () => void;
};

/**
 * One app in the router form: its logo and name, whether it takes every
 * account or which ones, and ways to change or drop it.
 */
export default function ConnectorRouterPickRow({ pick, app, onEdit, onRemove }: Props) {
    const name = app?.name || `App #${pick.connector_id}`;
    const accounts = pick.account_ids.map((id) => {
        const account = app?.account_list.find((entry) => entry.id == id);

        if (!account) return `Account #${id}`;

        return `${account.label}${account.owner_name ? ` (${account.owner_name})` : ""}${account.status == "connected" ? "" : `, ${account.status}`}`;
    });
    const detail = accounts.length ? accounts.join(", ") : "Every account";

    return (
        <Row className="w-full gap-2.5! flex-nowrap items-center px-3 py-2 border-0 border-b border-solid border-hairline last:border-b-0">
            <ConnectorLogo logo={app?.logo || ""} name={name} />
            <Stack className="grow min-w-0 gap-0!">
                <Span className="text-sm leading-5 truncate text-ink">{name}</Span>
                <Span title={detail} className="text-xs leading-4 truncate w-full text-ink-secondary">
                    {detail}
                </Span>
            </Stack>
            <Button
                title={`Change ${name}'s accounts`}
                aria-label={`Change ${name}'s accounts`}
                type="button"
                variant="ghost"
                color="gray"
                size="small"
                className="shrink-0 p-1!"
                onClick={onEdit}
            >
                <Pencil size={14} aria-hidden />
            </Button>
            <Button
                title={`Remove ${name}`}
                aria-label={`Remove ${name}`}
                type="button"
                variant="ghost"
                color="gray"
                size="small"
                className="shrink-0 p-1!"
                onClick={onRemove}
            >
                <X size={14} aria-hidden />
            </Button>
        </Row>
    );
}
