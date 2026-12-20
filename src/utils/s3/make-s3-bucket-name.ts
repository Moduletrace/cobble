type Params = {
    /**
     * The install's name (Settings > General > App name) or its slug.
     */
    name: string;
};

/**
 * A bucket name made from the install's name: lowercase letters, digits and
 * single hyphens, 3 to 63 characters (the rules every S3 service shares).
 */
export default function makeS3BucketName({ name }: Params) {
    const slug = String(name || "")
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 63)
        .replace(/-+$/g, "");

    return slug.length >= 3 ? slug : `${slug || "cobble"}-data`.slice(0, 63);
}
