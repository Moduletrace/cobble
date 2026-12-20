import Stack from "@moduletrace/twui/layout/Stack";
import type { S3SetupStep } from "@/src/functions/backend/s3/test-s3-setup";
import S3SetupStepLine from "./s3-setup-step-line";

type Props = {
    steps: S3SetupStep[];
};

/**
 * What a test of the setup found, one line per step, so a missing
 * permission is named where the form is.
 */
export default function S3SetupSteps({ steps }: Props) {
    return (
        <Stack className="w-full gap-2! items-stretch" aria-live="polite">
            {steps.map((step) => (
                <S3SetupStepLine key={step.label} step={step} />
            ))}
        </Stack>
    );
}
