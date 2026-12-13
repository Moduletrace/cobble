import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import type { HarnessOverviewPayload, PublicHarnessProvider } from "@/src/types";
import ProviderRow from "./provider-row";

type Props = {
    title: string;
    providers: PublicHarnessProvider[];
    onChanged: (overview: HarnessOverviewPayload, msg: string) => void;
    onError: (msg: string) => void;
};

/**
 * One kind of provider under its label: the CLI accounts, or the providers
 * reached by API. Nothing renders while it has none.
 */
export default function ProvidersSection({ title, providers, onChanged, onError }: Props) {
    if (!providers.length) return null;

    return (
        <Stack className="w-full gap-0! items-stretch">
            <Span className="pt-1 text-[11px] font-bold uppercase tracking-wide leading-4 text-ink-secondary">
                {title}
            </Span>
            {providers.map((provider) => (
                <ProviderRow key={provider.id} provider={provider} onChanged={onChanged} onError={onError} />
            ))}
        </Stack>
    );
}
