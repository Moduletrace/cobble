import { X } from "lucide-react";
import Input from "@moduletrace/twui/form/Input";
import Button from "@moduletrace/twui/layout/Button";
import Row from "@moduletrace/twui/layout/Row";
import type { CustomContainerVolume } from "@/src/schemas/custom-container-schema";

type Props = {
    index: number;
    volume: CustomContainerVolume;
    onChange: (volume: CustomContainerVolume) => void;
    onRemove: () => void;
};

/**
 * One volume of a container: its name (its folder on the data volume)
 * and the path it is mounted at inside the container.
 */
export default function ContainerVolumeRow({ index, volume, onChange, onRemove }: Props) {
    return (
        <Row className="w-full gap-2! flex-nowrap items-end">
            <Input
                id={`container-volume-name-${index}`}
                title="Volume name"
                label={index == 0 ? "Name" : undefined}
                showLabel={index == 0}
                placeholder="pgdata"
                defaultValue={volume.name}
                autoComplete="off"
                className="font-mono"
                wrapperWrapperProps={{ className: "w-2/5 shrink-0" }}
                onChange={(e) => onChange({ ...volume, name: e.target.value.trim() })}
            />
            <Input
                id={`container-volume-target-${index}`}
                title="Path inside the container"
                label={index == 0 ? "Path inside the container" : undefined}
                showLabel={index == 0}
                placeholder="/var/lib/postgresql/data"
                defaultValue={volume.target}
                autoComplete="off"
                className="font-mono"
                onChange={(e) => onChange({ ...volume, target: e.target.value.trim() })}
            />
            <Button type="button" variant="ghost" color="gray" size="small" title="Remove this volume" onClick={onRemove} className="shrink-0">
                <X size={14} aria-hidden />
            </Button>
        </Row>
    );
}
