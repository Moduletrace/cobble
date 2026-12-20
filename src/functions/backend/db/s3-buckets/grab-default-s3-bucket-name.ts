import { SiteData } from "@/src/data/site-data";
import installDisplayName from "@/src/utils/install-display-name";
import makeS3BucketName from "@/src/utils/s3/make-s3-bucket-name";
import grabInstallName from "../app-settings/grab-install-name";

/**
 * The bucket name a new bucket gets: the slug of the install's name
 * (Settings > General > App name), else of the site's.
 */
export default async function grabDefaultS3BucketName() {
    const install_name = await grabInstallName().catch(() => "");

    return makeS3BucketName({ name: installDisplayName({ install_name }) || SiteData["SiteName"] });
}
