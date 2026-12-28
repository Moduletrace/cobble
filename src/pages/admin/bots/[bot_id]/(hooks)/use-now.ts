import { useEffect, useState } from "react";

/**
 * The time, kept moving while `active`, for what shows how long something
 * has been going.
 */
export default function useNow({ active, every_ms = 1000 }: { active: boolean; every_ms?: number }) {
    const [now, setNow] = useState(() => Date.now());

    useEffect(() => {
        if (!active) return;

        setNow(Date.now());

        const timer = setInterval(() => setNow(Date.now()), every_ms);

        return () => clearInterval(timer);
    }, [active, every_ms]);

    return now;
}
