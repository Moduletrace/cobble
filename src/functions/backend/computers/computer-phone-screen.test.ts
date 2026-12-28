import { afterEach, describe, expect, test } from "bun:test";
import computerPhoneScreen from "./computer-phone-screen";

let server: ReturnType<typeof Bun.serve> | undefined;

afterEach(() => server?.stop(true));

function agent(answer: (req: Request) => Response | Promise<Response>) {
    server = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: answer });

    return { base_url: `http://127.0.0.1:${server.port}`, token: "secret" };
}

describe("computerPhoneScreen", () => {
    test("reads without a size, and sends one or null as given", async () => {
        const seen: unknown[] = [];
        const computer = agent(async (req) => {
            seen.push([req.method, req.headers.get("authorization"), req.method == "POST" ? await req.json() : null]);
            return Response.json({ fitted: true });
        });

        expect(await computerPhoneScreen({ computer })).toBe(true);
        await computerPhoneScreen({ computer, fit: { width: 390, height: 700 } });
        await computerPhoneScreen({ computer, fit: null });

        expect(seen).toEqual([
            ["GET", "Bearer secret", null],
            ["POST", "Bearer secret", { fit: { width: 390, height: 700 } }],
            ["POST", "Bearer secret", { fit: null }],
        ]);
    });

    test("says why an older or busy computer can't", async () => {
        const older = agent(() => Response.json({}, { status: 404 }));
        await expect(computerPhoneScreen({ computer: older, fit: null })).rejects.toThrow("older image");
        server?.stop(true);

        const busy = agent(() => Response.json({}, { status: 409 }));
        await expect(computerPhoneScreen({ computer: busy, fit: { width: 1, height: 1 } })).rejects.toThrow("A bot is using");
    });
});
