/**
 * An S3 failure in words the user can act on. The services answer a missing
 * permission with a bare "Access Denied", which says nothing about which
 * permission; on a key that can list but not write it is the token's scope.
 */
export default function s3ErrorMessage({ error }: { error: unknown }) {
    const message = error instanceof Error ? error.message : String(error);
    const code = (error as { code?: string } | null)?.code || "";

    if (code == "AccessDenied" || /access denied/i.test(message)) {
        return `${message}. The key may read this bucket but not write to it: give its token write permission (on Cloudflare R2, "Object Read & Write"), then try again.`;
    }

    if (code == "InvalidAccessKeyId" || code == "SignatureDoesNotMatch") {
        return `${message}. Check the access key id and the secret access key.`;
    }

    return message;
}
