import { useState } from "react";
import Button from "@moduletrace/twui/layout/Button";
import Row from "@moduletrace/twui/layout/Row";
import Stack from "@moduletrace/twui/layout/Stack";
import { isCliProvider } from "@/src/dict/harness-provider-dict";
import { Plus } from "lucide-react";
import type {
    HarnessOverviewPayload,
    PublicHarnessProvider,
} from "@/src/types";
import AddModalShell from "@/src/layouts/bots/(partials)/add-modal-shell";
import SettingsGroup from "../../(partials)/settings-group";
import SettingsStatus from "../../(partials)/settings-status";
import ProviderForm from "./provider-form";
import ProvidersSection from "./providers-section";

type Props = {
    providers: PublicHarnessProvider[];
    previewLimit?: number;
    cli_available?: boolean;
    onChanged: (overview: HarnessOverviewPayload) => void;
};

/**
 * Where models come from. Each change saves right away and refreshes the
 * whole page's data.
 */
export default function ProvidersGroup({
    providers,
    previewLimit,
    cli_available,
    onChanged,
}: Props) {
    const [viewingAll, setViewingAll] = useState(false);
    const [adding, setAdding] = useState(false);
    const [status, setStatus] = useState<{
        error?: boolean;
        success?: boolean;
        msg?: string;
    }>();

    // CLI accounts are few and always shown; only the API list is cut to the preview.
    const cli = providers.filter((provider) => isCliProvider(provider.kind));
    const api = providers.filter((provider) => !isCliProvider(provider.kind));
    const cut = previewLimit !== undefined && api.length > previewLimit;

    const changed = (overview: HarnessOverviewPayload, msg: string) => {
        setStatus({ success: true, msg });
        onChanged(overview);
    };

    const failed = (msg: string) => setStatus({ error: true, msg });
    const sections = (api_shown: PublicHarnessProvider[]) => (
        <Stack className="w-full gap-4! items-stretch">
            <ProvidersSection
                title="API providers"
                providers={api_shown}
                onChanged={changed}
                onError={failed}
            />
            <ProvidersSection
                title="CLI accounts"
                providers={cli}
                onChanged={changed}
                onError={failed}
            />
        </Stack>
    );

    const addButton = (
        <Button
            title="Add a provider"
            type="button"
            variant="outlined"
            color="gray"
            size="small"
            className="ml-auto shrink-0"
            onClick={() => {
                setStatus(undefined);
                setAdding(true);
            }}
        >
            <Plus size={16} aria-hidden />
            Add a provider
        </Button>
    );

    return (
        <SettingsGroup
            title="Providers"
            description="Where models come from. Keys are encrypted and never shown again. Model lists refresh every hour."
        >
            {sections(cut ? api.slice(0, previewLimit) : api)}
            {viewingAll && (
                <AddModalShell
                    open
                    setOpen={setViewingAll}
                    title="All providers"
                    headerAction={addButton}
                    wide
                >
                    <Stack className="mt-3 w-full max-h-[60vh] items-stretch overflow-y-auto gap-0!">
                        {sections(api)}
                    </Stack>
                    <SettingsStatus status={status} />
                </AddModalShell>
            )}
            {adding ? (
                <AddModalShell
                    open
                    setOpen={(next) => !next && setAdding(false)}
                    title="Add a provider"
                    description="Connect a provider by API or choose a CLI account."
                >
                    <Stack className="w-full items-stretch pt-4">
                        <ProviderForm
                            cli_available={cli_available}
                            onSaved={(overview, msg) => {
                                setAdding(false);
                                changed(overview, msg);
                            }}
                            onCancel={() => setAdding(false)}
                        />
                    </Stack>
                </AddModalShell>
            ) : (
                <Row className="gap-3! items-center justify-between">
                    <SettingsStatus status={status} />
                    {cut && (
                        <Button
                            type="button"
                            title="View all API providers"
                            variant="ghost"
                            color="text"
                            size="small"
                            onClick={() => {
                                setStatus(undefined);
                                setViewingAll(true);
                            }}
                        >
                            View all API providers ({api.length})
                        </Button>
                    )}
                    {addButton}
                </Row>
            )}
        </SettingsGroup>
    );
}
