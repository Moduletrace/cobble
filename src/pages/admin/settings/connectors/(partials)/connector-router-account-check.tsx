import Checkbox from "@moduletrace/twui/form/Checkbox";
import type { ConnectorRouterAccount } from "@/src/types";

type Props = {
    account: ConnectorRouterAccount;
    checked: boolean;
    onChange: (checked: boolean) => void;
};

/**
 * One account the Add app modal offers: its label, whose it is, and its
 * status when it isn't connected.
 */
export default function ConnectorRouterAccountCheck({ account, checked, onChange }: Props) {
    const label = `${account.label}${account.owner_name ? ` · ${account.owner_name}` : ""}${account.status == "connected" ? "" : ` (${account.status})`}`;

    return <Checkbox title={label} label={label} checked={checked} clickDispatchHandler={onChange} />;
}
