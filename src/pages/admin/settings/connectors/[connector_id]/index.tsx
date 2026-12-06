import ConnectorConnectionSection from "../(sections)/connector-connection-section";
import settingsConnectorPageMeta from "../(functions)/settings-connector-page-meta";

export default function AdminSettingsConnectorPage() {
    return <ConnectorConnectionSection />;
}

export const meta = settingsConnectorPageMeta();
