import ProviderPicker from "./provider-picker";
import type { HarnessProviderChoice } from "@/src/types";

export const InheritProviderValue = "inherit";
export const AnyProviderValue = "any";

type Props = {
    id: string;
    providers: HarnessProviderChoice[];
    provider_id: number | null;
    /**
     * On a bot's page: offer the default, titled this.
     */
    inherit_title?: string;
    inherit?: boolean;
    reset: { title: string; onClick: () => void; disabled: boolean };
    onChange: (value: { provider_id: number | null; inherit: boolean }) => void;
};

/**
 * Where a harness gets its models: any provider, or one of them. On a
 * bot's page it can also use the default setting instead.
 */
export default function HarnessProviderSelect({
    id,
    providers,
    provider_id,
    inherit_title,
    inherit,
    reset,
    onChange,
}: Props) {
    const value = inherit
        ? InheritProviderValue
        : provider_id
          ? String(provider_id)
          : AnyProviderValue;

    return (
        <ProviderPicker
            id={id}
            reset={{
                ...reset,
                status: reset.disabled ? (inherit ? "Inherited" : "Unset") : undefined,
            }}
            value={value}
            options={[
                ...(inherit_title ? [{ value: InheritProviderValue, kind: "inherit", shared: true, title: inherit_title }] : []),
                { value: AnyProviderValue, kind: "any", shared: true, title: "Any provider" },
                ...providers.map((provider) => ({
                    value: String(provider.id),
                    title: provider.name,
                    kind: provider.kind,
                })),
            ]}
            onChange={(picked) =>
                onChange({
                    inherit: picked == InheritProviderValue,
                    provider_id:
                        picked == InheritProviderValue || picked == AnyProviderValue
                            ? null
                            : Number(picked),
                })
            }
        />
    );
}
