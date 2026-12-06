import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import { twMerge } from "tailwind-merge";
import type { ConnectorRouterApp } from "@/src/types";
import ConnectorLogo from "./connector-logo";

type Props = {
    app: ConnectorRouterApp;
};

/**
 * One app of a router, as its row lists it: logo and name (with the
 * accounts it uses, when it picked some), faded when no account for it is
 * connected any more (its tools have nothing to run
 * through until someone signs in again).
 */
export default function ConnectorRouterAppTag({ app }: Props) {
    const picked = app.all_accounts ? "" : app.account_list.map((account) => account.label).join(", ");
    const title = app.all_accounts
        ? app.accounts
            ? `${app.name}: every account (${app.accounts} connected)`
            : `${app.name}: no account connected`
        : `${app.name}: ${picked || "no account left"}`;

    return (
        <Row
            title={title}
            className={twMerge(
                "gap-1.5! flex-nowrap items-center rounded-default border border-solid border-hairline px-2 py-0.5",
                (app.all_accounts ? !app.accounts : !app.account_list.some((account) => account.status == "connected")) &&
                    "opacity-60",
            )}
        >
            <ConnectorLogo logo={app.logo} name={app.name} small />
            <Span className="text-xs leading-4 text-ink">{picked ? `${app.name} · ${picked}` : app.name}</Span>
        </Row>
    );
}
