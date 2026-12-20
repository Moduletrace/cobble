import SettingsShell from "../(partials)/settings-shell";
import settingsPageMeta from "../(functions)/settings-page-meta";
import S3BucketsSection from "./(sections)/s3-buckets-section";

export default function AdminSettingsStoragePage() {
    return (
        <SettingsShell
            title="Storage"
            description="S3 and Cloudflare R2 buckets: where backups can be sent and where bots can keep files."
        >
            <S3BucketsSection />
        </SettingsShell>
    );
}

export const meta = settingsPageMeta({ label: "Storage" });
