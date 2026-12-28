import type { IncomingMessage, ServerResponse } from "node:http";
import { AgentConfig } from "./config";
import type { PhoneScreen } from "./create-phone-screen";
import phoneScreenSize from "./phone-screen-size";
import readJsonBody from "./read-json-body";
import sendJson from "./send-json";

type Params = {
    req: IncomingMessage;
    res: ServerResponse;
    phone_screen: PhoneScreen;
};

/**
 * `GET /api/screen`: whether the screen is phone sized now (`{ fitted }`).
 * `POST` `{ fit: { width, height } }` makes it so, in the shape of that
 * view, and `{ fit: null }` gives it back. 409 while a browser tool call
 * runs.
 */
export default async function handleScreen({ req, res, phone_screen }: Params) {
    if (req.method == "POST") {
        const body = await readJsonBody({ req, max_bytes: 1024 });

        if (body?.fit === null) {
            await phone_screen.restore();
        } else {
            const size = phoneScreenSize({
                width: Number(body?.fit?.width),
                height: Number(body?.fit?.height),
                scale: AgentConfig.Scale,
            });

            if (!size) return sendJson({ res, status: 400, body: { error: "Give the view's width and height." } });

            if (!(await phone_screen.fit(size))) {
                return sendJson({ res, status: 409, body: { error: "A bot is using the browser." } });
            }
        }
    }

    sendJson({ res, body: { fitted: phone_screen.fitted() } });
}
