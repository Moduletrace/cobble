import { Check, CircleAlert, Minus } from "lucide-react";
import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import type { S3SetupStep } from "@/src/functions/backend/s3/test-s3-setup";

type Props = {
    step: S3SetupStep;
};

/**
 * One step of a setup test: an icon and a word for how it went (never
 * colour alone), its name, and what was found.
 */
export default function S3SetupStepLine({ step }: Props) {
    const Icon = step.status == "ok" ? Check : step.status == "fail" ? CircleAlert : Minus;
    const word = step.status == "ok" ? "Worked" : step.status == "fail" ? "Failed" : "Not tried";

    return (
        <Row className="w-full gap-2! flex-nowrap items-start" role={step.status == "fail" ? "alert" : undefined}>
            <Icon size={14} aria-hidden className="mt-0.5 shrink-0" />
            <Stack className="gap-0! items-stretch min-w-0">
                <Span className="text-[13px] leading-[18px] text-ink">
                    {step.label}: {word}
                </Span>
                {step.detail ? (
                    <Span className="text-[12px] leading-4 text-ink-secondary">{step.detail}</Span>
                ) : null}
            </Stack>
        </Row>
    );
}
