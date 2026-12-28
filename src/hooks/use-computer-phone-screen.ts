import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { AppData } from "@/src/data/app-data";
import postAdminApi from "@/src/layouts/bots/(functions)/post-admin-api";
import type { ComputerPhoneScreenState } from "@/src/pages/api/admin/computers/phone-screen";

type Params = {
    computer_id: number;
    /**
     * What holds the screen: on a phone its size is the shape asked for
     * (a wide window asks for `AppData.ComputerPhoneScreenShape`).
     */
    frame_ref: RefObject<HTMLElement | null>;
};

/**
 * The computer's screen as this view may borrow it, phone sized. It's read
 * again every `AppData.ComputerPhoneScreenPollMs`, since a bot's run takes
 * it back by itself and another viewer may change it, and given back when
 * the view that asked for it closes.
 */
export default function useComputerPhoneScreen({ computer_id, frame_ref }: Params) {
    const [state, setState] = useState<ComputerPhoneScreenState>();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string>();
    const borrowed = useRef(false);
    const changing = useRef(false);

    const post = useCallback(
        async (body: { fit?: { width: number; height: number } | null }) =>
            await postAdminApi<ComputerPhoneScreenState>({
                path: "computers/phone-screen",
                body: { computer_id, ...body },
            }).catch(() => null),
        [computer_id],
    );

    useEffect(() => {
        let closed = false;

        const read = async () => {
            if (document.hidden || changing.current) return;

            const res = await post({});

            // A change made meanwhile knows better than this read.
            if (closed || changing.current || !res?.success || !res.singleRes) return;

            borrowed.current = borrowed.current && res.singleRes.fitted;
            setState(res.singleRes);
        };

        read();

        const timer = setInterval(read, AppData.ComputerPhoneScreenPollMs);

        return () => {
            closed = true;
            clearInterval(timer);

            if (borrowed.current) {
                borrowed.current = false;
                post({ fit: null });
            }
        };
    }, [post]);

    const toggle = async () => {
        const frame = frame_ref.current;

        if (!frame || changing.current) return;

        changing.current = true;
        setLoading(true);
        setError(undefined);

        const shape = window.matchMedia(AppData.PhoneWidthQuery).matches
            ? { width: frame.clientWidth, height: frame.clientHeight }
            : AppData.ComputerPhoneScreenShape;
        const fit = state?.fitted ? null : shape;

        // Asked for: given back on close even if the answer never comes.
        if (fit) borrowed.current = true;

        const res = await post({ fit });

        changing.current = false;
        setLoading(false);

        if (res?.success && res.singleRes) {
            borrowed.current = res.singleRes.fitted;
            setState(res.singleRes);
            return;
        }

        setError(res?.msg || "Couldn't change the computer's screen.");
    };

    return { fitted: Boolean(state?.fitted), busy: Boolean(state?.busy), loading, error, toggle };
}
