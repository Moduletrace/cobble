import AppError from "@/src/utils/app-error";
import type { S3Config } from "./s3-types";

/**
 * The address requests go to: the one given, else Amazon's for the region.
 * Only http(s) is accepted, and no trailing slash is kept.
 */
export default function s3Endpoint({ config }: { config: Pick<S3Config, "provider" | "endpoint" | "region"> }) {
    const given = (config.endpoint || "").trim().replace(/\/+$/, "");

    if (!given) {
        if (config.provider != "aws") {
            throw new AppError("This service needs its endpoint address.");
        }

        return `https://s3.${(config.region || "us-east-1").trim()}.amazonaws.com`;
    }

    let url: URL;

    try {
        url = new URL(given);
    } catch {
        throw new AppError("The endpoint isn't a valid address. Use something like https://<account>.r2.cloudflarestorage.com");
    }

    if (url.protocol != "https:" && url.protocol != "http:") {
        throw new AppError("The endpoint has to start with https:// (or http:// for a service on your own network).");
    }

    return `${url.origin}${url.pathname.replace(/\/+$/, "")}`;
}

/**
 * R2 signs with the region "auto"; everything else with its own region.
 */
export function s3SigningRegion({ config }: { config: Pick<S3Config, "provider" | "region"> }) {
    if (config.provider == "r2") return "auto";

    return (config.region || "us-east-1").trim() || "us-east-1";
}
