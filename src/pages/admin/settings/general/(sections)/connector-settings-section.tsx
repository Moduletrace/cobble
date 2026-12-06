import { useContext } from "react";
import { AppContext } from "@/src/pages/__root";
import isPassThroughUser from "@/src/utils/rbac/is-pass-through-user";
import SettingsGroup from "../../(partials)/settings-group";
import ConnectorSettingsForm from "../(partials)/connector-settings-form";

/**
 * How many connector actions one run may take. Only the super admin sees
 * it, since a provider bills every action.
 */
export default function ConnectorSettingsSection() {
    const { pageProps } = useContext(AppContext);

    if (!isPassThroughUser({ user_types: pageProps?.user_types })) return null;

    return (
        <SettingsGroup
            title="Connectors"
            description="Each call a bot makes in a connected app is one action, and the provider bills it. This caps how many one run may take."
            id="connectors"
        >
            <ConnectorSettingsForm settings={pageProps?.connector_settings} />
        </SettingsGroup>
    );
}
