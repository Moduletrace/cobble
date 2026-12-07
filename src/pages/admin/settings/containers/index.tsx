import ContainersSection from "./(sections)/containers-section";
import SettingsShell from "../(partials)/settings-shell";
import settingsPageMeta from "../(functions)/settings-page-meta";

export default function AdminSettingsContainersPage() {
    return (
        <SettingsShell
            title="Containers"
            description="Docker containers of any image, run beside your computers on Cobble's network."
        >
            <ContainersSection />
        </SettingsShell>
    );
}

export const meta = settingsPageMeta({ label: "Containers" });
