type Params = {
    name: string;
};

/**
 * Why a bucket name is refused, or null when it is fine. Stricter than any
 * one service, so the same name works on all of them.
 */
export default function s3BucketNameProblem({ name }: Params) {
    if (name.length < 3 || name.length > 63) {
        return "A bucket name is 3 to 63 characters long.";
    }

    if (!/^[a-z0-9][a-z0-9-]*[a-z0-9]$/.test(name)) {
        return "A bucket name uses lowercase letters, digits and hyphens, and starts and ends with a letter or digit.";
    }

    if (/^\d+\.\d+\.\d+\.\d+$/.test(name)) {
        return "A bucket name can't look like an IP address.";
    }

    return null;
}
