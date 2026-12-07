import AppError from "@/src/utils/app-error";
import grabServices from "./grab-services";

/**
 * One service, or an `AppError`.
 */
export default async function grabService({ service_id }: { service_id: number | string }) {
    const service = (await grabServices({ service_id }))[0];

    if (!service) throw new AppError(`Service #${service_id} doesn't exist.`);

    return service;
}
