import { describe, expect, test } from "bun:test";
import { renderToString } from "react-dom/server";
import type { PublicS3Bucket } from "@/src/types";
import S3BucketRow from "./s3-bucket-row";

function bucket(overrides: Partial<PublicS3Bucket>): PublicS3Bucket {
    return {
        id: 1,
        title: "Backups on R2",
        provider: "r2",
        endpoint: "https://abc.r2.cloudflarestorage.com",
        region: "auto",
        bucket: "moduletrace",
        access_key_id: "AKIA",
        is_primary: false,
        enabled: true,
        backups_enabled: true,
        backups_keep: 10,
        move_status: "idle",
        move_to: null,
        move_error: null,
        bots: [],
        workspaces: [],
        ...overrides,
    };
}

function render(overrides: Partial<PublicS3Bucket>) {
    /**
     * React puts `<!-- -->` between interpolated values; the text is what
     * is asserted.
     */
    return renderToString(
        <S3BucketRow
            bucket={bucket(overrides)}
            bots={[{ id: 4, name: "Researcher" }]}
            workspaces={[]}
            onEdit={() => {}}
            onChanged={() => {}}
            onError={() => {}}
        />,
    ).replace(/<!-- -->/g, "");
}

/**
 * One bucket in the list: where it is, whether it is the primary, how a
 * rename stands and who reaches it.
 */
describe("S3BucketRow", () => {
    test("a bucket nobody was given says only the coordinator has it", () => {
        const html = render({});

        expect(html).toContain("Backups on R2");
        expect(html).toContain("moduletrace");
        expect(html).toContain("Cloudflare R2");
        expect(html).toContain("only the coordinator can use it");
        expect(html).toContain("Who gets it");
    });

    test("the primary bucket is marked and says backups go there", () => {
        const html = render({ is_primary: true });

        expect(html).toContain("Primary");
        expect(html).toContain("Backups are sent here, 10 of each kind kept");
    });

    test("a bot and a workspace given the bucket are listed", () => {
        const html = render({ bots: [{ id: 4, name: "Researcher" }], workspaces: [{ id: 2, name: "Moduletrace LTD" }] });

        expect(html).toContain("Researcher");
        expect(html).toContain("Moduletrace LTD");
        expect(html).toContain("Given to Researcher, Moduletrace LTD (every bot there).");
        expect(html).not.toContain("only the coordinator can use it");
    });

    test("a rename that is copying names the new bucket and promises the old one stays until checked", () => {
        const html = render({ move_status: "copying", move_to: "acme" });

        expect(html).toContain("Copying everything to acme");
        expect(html).toContain("deleted only once the copy is checked");
    });

    test("a failed rename says the old bucket is untouched and offers to try again", () => {
        const html = render({ move_status: "failed", move_to: "acme", move_error: "The copy of a.txt doesn't match" });

        expect(html).toContain("Renaming to acme failed");
        expect(html).toContain("untouched and still in use");
        expect(html).toContain("Try again");
        expect(html).toContain("Keep the old name");
    });
});
