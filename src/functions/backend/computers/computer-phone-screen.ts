import type { ComputerPhoneScreenRequest } from "@/src/schemas/computer-schema";
import AppError from "@/src/utils/app-error";
import computerFetch, { type ComputerApi } from "./computer-fetch";

type Params = {
    computer: ComputerApi;
    /**
     * As in the request: a size, null to give the screen back, left out to
     * read it.
     */
    fit?: ComputerPhoneScreenRequest["fit"];
};

/**
 * Reads or changes whether a computer's screen is phone sized (its agent's
 * `/api/screen`). Returns whether it is now.
 */
export default async function computerPhoneScreen({ computer, fit }: Params) {
    const res = await computerFetch({
        computer,
        path: "/api/screen",
        init:
            fit === undefined
                ? {}
                : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ fit }) },
        timeout_ms: 30_000,
    });

    if (res.status == 404) {
        throw new AppError("This computer runs an older image. A super admin can rebuild it in its settings.");
    }

    if (res.status == 409) throw new AppError("A bot is using this browser right now. Try again when it's done.");
    if (!res.ok) throw new AppError("The computer couldn't change its screen.");

    return Boolean(((await res.json()) as { fitted?: boolean }).fitted);
}
