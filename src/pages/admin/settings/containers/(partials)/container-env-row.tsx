import { X } from "lucide-react";
import Input from "@moduletrace/twui/form/Input";
import Select from "@moduletrace/twui/form/Select";
import Button from "@moduletrace/twui/layout/Button";
import Row from "@moduletrace/twui/layout/Row";
import type { CustomContainerEnvRef } from "@/src/schemas/custom-container-schema";

type Props = {
    index: number;
    entry: CustomContainerEnvRef;
    /** The general envs it may read, from Settings > Environment. */
    keys: { key: string; description: string }[];
    onChange: (entry: CustomContainerEnvRef) => void;
    onRemove: () => void;
};

/**
 * One variable of a container: which Settings > Environment key its value
 * comes from, and its name inside the container (the key's own name
 * unless renamed).
 */
export default function ContainerEnvRow({ index, entry, keys, onChange, onRemove }: Props) {
    const known = keys.some((item) => item.key == entry.key);

    return (
        <Row className="w-full gap-2! flex-nowrap items-end">
            <Select
                id={`container-env-key-${index}`}
                title="From Environment"
                label={index == 0 ? "From Environment" : undefined}
                showLabel={index == 0}
                value={entry.key}
                options={[
                    { value: "", title: "Pick an env" },
                    ...(entry.key && !known ? [{ value: entry.key, title: `${entry.key} (not set)` }] : []),
                    ...keys.map((item) => ({ value: item.key, title: item.description ? `${item.key}: ${item.description}` : item.key })),
                ]}
                changeHandler={(value) => {
                    const key = String(value);

                    onChange({ key, name: !entry.name || entry.name == entry.key ? key : entry.name });
                }}
            />
            <Input
                key={`container-env-name-${index}-${entry.key}`}
                id={`container-env-name-${index}`}
                title="Variable name"
                label={index == 0 ? "As the variable" : undefined}
                showLabel={index == 0}
                placeholder="NAME"
                defaultValue={entry.name}
                autoComplete="off"
                className="font-mono"
                onChange={(e) => onChange({ ...entry, name: e.target.value.trim() })}
            />
            <Button type="button" variant="ghost" color="gray" size="small" title="Remove this variable" onClick={onRemove} className="shrink-0">
                <X size={14} aria-hidden />
            </Button>
        </Row>
    );
}
