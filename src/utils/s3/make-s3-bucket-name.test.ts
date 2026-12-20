import { describe, expect, test } from "bun:test";
import makeS3BucketName from "./make-s3-bucket-name";
import s3BucketNameProblem from "./s3-bucket-name-problem";

describe("makeS3BucketName", () => {
    test("makes the slug of an install's name", () => {
        expect(makeS3BucketName({ name: "Moduletrace LTD" })).toBe("moduletrace-ltd");
        expect(makeS3BucketName({ name: "  Café  Crème!! " })).toBe("cafe-creme");
    });

    test("pads a name too short and falls back when nothing is left", () => {
        expect(makeS3BucketName({ name: "AB" })).toBe("ab-data");
        expect(makeS3BucketName({ name: "!!!" })).toBe("cobble-data");
    });

    test("cuts a long name to 63 characters without a trailing hyphen", () => {
        const name = makeS3BucketName({ name: `${"a".repeat(62)} b` });

        expect(name.length).toBeLessThanOrEqual(63);
        expect(name.endsWith("-")).toBe(false);
        expect(s3BucketNameProblem({ name })).toBeNull();
    });

    test("every name it makes is one a service accepts", () => {
        for (const name of ["Cobble", "My App 2", "日本語", "a-b", "x"]) {
            expect(s3BucketNameProblem({ name: makeS3BucketName({ name }) })).toBeNull();
        }
    });
});

describe("s3BucketNameProblem", () => {
    test("refuses names a service would", () => {
        for (const name of ["ab", "UPPER", "-lead", "trail-", "has space", "under_score", "10.0.0.1", "a".repeat(64)]) {
            expect(s3BucketNameProblem({ name })).not.toBeNull();
        }
    });

    test("accepts plain names", () => {
        expect(s3BucketNameProblem({ name: "moduletrace-ltd" })).toBeNull();
    });
});
