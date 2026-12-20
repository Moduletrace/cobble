export const S3Providers = [
    {
        value: "aws",
        title: "Amazon S3",
        endpoint_hint: "https://s3.<region>.amazonaws.com",
        region_hint: "us-east-1",
    },
    {
        value: "r2",
        title: "Cloudflare R2",
        endpoint_hint: "https://<account id>.r2.cloudflarestorage.com",
        region_hint: "auto",
    },
    {
        value: "custom",
        title: "Other S3-compatible",
        endpoint_hint: "https://s3.example.com",
        region_hint: "us-east-1",
    },
] as const;

export type S3Provider = (typeof S3Providers)[number]["value"];

export const S3ProviderValues = S3Providers.map((provider) => provider.value);

/**
 * Where a bucket's move to a new name stands. `copying` is the only state
 * the old bucket is still the live one in.
 */
export const S3MoveStatuses = ["idle", "copying", "failed"] as const;

export type S3MoveStatus = (typeof S3MoveStatuses)[number];

/**
 * Prefixes on the bucket that Cobble writes itself, so nothing a bot saves
 * can land among the backups.
 */
export const S3BackupPrefix = "backups/";
export const S3BotPrefix = "bots/";

export const S3WorkspacePrefix = "workspaces/";

/**
 * Which part of a bucket a tool call works in: the bot's own folder, its
 * workspace's shared one, or (the coordinator only) the whole bucket
 * except the backups.
 */
export const S3Areas = ["own", "workspace", "bucket"] as const;

export type S3Area = (typeof S3Areas)[number];
