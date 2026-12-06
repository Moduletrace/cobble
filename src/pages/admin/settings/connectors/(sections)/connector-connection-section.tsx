import { useContext, useState } from "react";
import Link from "@moduletrace/twui/layout/Link";
import Row from "@moduletrace/twui/layout/Row";
import { ArrowLeft } from "lucide-react";
import TabButton from "@/src/components/general/tab-button";
import { AppContext } from "@/src/pages/__root";
import type { ConnectorAppsPagePayload } from "@/src/types";
import SettingsShell from "../../(partials)/settings-shell";
import ConnectorAppsSection from "./connector-apps-section";
import ConnectorRoutersSection from "./connector-routers-section";
import Spacer from "@moduletrace/twui/layout/Spacer";

type Tab = ConnectorAppsPagePayload["tab"];

const Tabs: { value: Tab; title: string }[] = [
    { value: "apps", title: "Apps" },
    { value: "routers", title: "Routers" },
];

/**
 * One connection's page: its apps, and its routers (named sets of its
 * connected apps a bot reaches through a few search and run tools). The tab
 * is kept in the address (`?tab=routers`), so a reload or a shared link
 * opens the same one.
 */
export default function ConnectorConnectionSection() {
    const { pageProps } = useContext(AppContext);
    const page = pageProps?.connector_apps_page as
        | ConnectorAppsPagePayload
        | undefined;
    const [tab, setTab] = useState<Tab>(page?.tab || "apps");

    if (!page) return null;

    const pick = (next: Tab) => {
        setTab(next);

        const url = new URL(window.location.href);

        if (next == "apps") url.searchParams.delete("tab");
        else url.searchParams.set("tab", next);

        window.history.replaceState(window.history.state, "", url.toString());
    };

    return (
        <SettingsShell
            title={page.connection.name}
            description={`What ${page.connection.name} offers: its apps, and routers that reach several of its connected apps through a few tools.`}
        >
            <Row className="w-full items-center gap-2!">
                <Link href="/admin/settings/connectors" className="text-sm">
                    <ArrowLeft size={14} aria-hidden className="mr-1 inline" />
                    All connectors
                </Link>
            </Row>

            <Spacer className="h-4" />

            <Row
                role="tablist"
                aria-label="Apps or routers"
                className="w-full gap-1! flex-nowrap"
            >
                {Tabs.map((entry) => (
                    <TabButton
                        key={entry.value}
                        title={entry.title}
                        active={entry.value == tab}
                        onPick={() => pick(entry.value)}
                    />
                ))}
            </Row>
            {tab == "routers" ? (
                <ConnectorRoutersSection />
            ) : (
                <ConnectorAppsSection />
            )}
        </SettingsShell>
    );
}
