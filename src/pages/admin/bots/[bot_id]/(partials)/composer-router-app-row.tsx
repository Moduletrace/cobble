import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import ConnectorLogo from "@/src/pages/admin/settings/connectors/(partials)/connector-logo";
import type { ConnectorRouterApp } from "@/src/types";

type Props = {
    app: ConnectorRouterApp;
};

/**
 * One app a router brings, listed under the router in the composer's tools
 * modal, so the apps the bot reaches through it read as apps rather than as
 * a line of names: its logo, its name, and the accounts it uses.
 */
export default function ComposerRouterAppRow({ app }: Props) {
    const accounts = app.all_accounts
        ? app.accounts
            ? "Your accounts, and any given here"
            : "No account connected yet"
        : app.account_list.map((account) => account.label).join(", ") || "No account left";

    return (
        <Row className="w-full gap-2.5! flex-nowrap items-center pl-8 pr-3 py-1.5">
            <ConnectorLogo logo={app.logo} name={app.name} />
            <Stack className="grow min-w-0 gap-0!">
                <Span className="text-sm leading-5 truncate text-ink">{app.name}</Span>
                <Span title={accounts} className="text-xs leading-4 truncate w-full text-ink-secondary">
                    {accounts}
                </Span>
            </Stack>
        </Row>
    );
}
