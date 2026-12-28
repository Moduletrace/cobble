import { useState } from "react";
import SearchSelect from "@moduletrace/twui/form/SearchSelect";
import type { EnvKeyOption } from "@/src/types";

type Props = {
    id: string;
    title: string;
    envs: EnvKeyOption[];
    /**
     * The env picked now; null while the value is typed in.
     */
    chosen: string | null;
    onChange: (key: string | null) => void;
};

/**
 * Searchable picker of one general env, by key or description. Clearing it
 * goes back to a typed value.
 */
export default function EnvKeySelect({ id, title, envs, chosen, onChange }: Props) {
    // SearchSelect reads its value only on mount, so it is remounted when the
    // env changes from outside (a new env saved, a header row removed), but
    // not on its own picks, which would drop the focus.
    const [shown, setShown] = useState(chosen);
    const [version, setVersion] = useState(0);

    if (shown != chosen) {
        setShown(chosen);
        setVersion(version + 1);
    }

    const missing = Boolean(chosen) && !envs.some((env) => env.key == chosen);
    const options = envs.map((env) => ({
        value: env.key,
        title: env.description ? `${env.key} - ${env.description}` : env.key,
    }));

    if (chosen && missing) options.push({ value: chosen, title: `${chosen} (not set)` });

    return (
        <SearchSelect
            key={`${version}-${missing}`}
            id={id}
            title={title}
            label={title}
            showLabel
            placeholder="Type a value below, or search envs"
            options={options}
            defaultValues={chosen ? [chosen] : []}
            wrapperWrapperProps={{ className: "flex-1 min-w-0" }}
            // Its input's id comes from the label, which several rows share:
            // the browser would focus the first row's.
            labelProps={{ onClick: (e) => e.preventDefault() }}
            changeHandler={(value) => {
                const next = (Array.isArray(value) ? value[0] : value) || null;

                // It also reports on mount, and when only a search is
                // cleared: neither may wipe a typed value.
                if (next == chosen) return;

                setShown(next);
                onChange(next);
            }}
        />
    );
}
