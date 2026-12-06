import { AppData } from "@/src/data/app-data";
import type { ConnectorSettingsOverview } from "@/src/types";
import grabConnectorActionsPerRun from "./grab-connector-actions-per-run";

/**
 * The install's connector settings with the code's default and ceiling, for
 * Settings > General > Connectors and for a bot quoting them.
 */
export default async function grabConnectorSettingsOverview(): Promise<ConnectorSettingsOverview> {
    return {
        actions_per_run: await grabConnectorActionsPerRun(),
        default_actions_per_run: AppData.ConnectorActionsPerRun,
        max_actions_per_run: AppData.ConnectorActionsPerRunMax,
    };
}
