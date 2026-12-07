import ServicesSection from "./(sections)/services-section";
import SettingsShell from "../(partials)/settings-shell";
import settingsPageMeta from "../(functions)/settings-page-meta";

export default function AdminSettingsServicesPage() {
    return (
        <SettingsShell
            title="Services"
            description="Processes Cobble keeps running on your computers, checked every minute and started again when they fail."
        >
            <ServicesSection />
        </SettingsShell>
    );
}

export const meta = settingsPageMeta({ label: "Services" });
