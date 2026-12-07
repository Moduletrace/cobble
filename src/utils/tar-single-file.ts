type Params = {
    /** The file's name inside the archive, e.g. `Dockerfile`. */
    name: string;
    content: string;
};

const Block = 512;

/**
 * A tar archive (ustar) holding one regular file: the build context
 * docker's `/build` takes for a Dockerfile with nothing else beside it.
 */
export default function tarSingleFile({ name, content }: Params): Uint8Array<ArrayBuffer> {
    const encoder = new TextEncoder();
    const body = encoder.encode(content);
    const header = new Uint8Array(Block);

    const write = ({ text, offset, length }: { text: string; offset: number; length: number }) => {
        header.set(encoder.encode(text).slice(0, length), offset);
    };
    const octal = ({ value, length }: { value: number; length: number }) => `${value.toString(8).padStart(length - 1, "0")}\0`;

    if (encoder.encode(name).length > 100) throw new Error(`A tar name holds at most 100 bytes.`);

    write({ text: name, offset: 0, length: 100 });
    write({ text: octal({ value: 0o644, length: 8 }), offset: 100, length: 8 });
    write({ text: octal({ value: 0, length: 8 }), offset: 108, length: 8 });
    write({ text: octal({ value: 0, length: 8 }), offset: 116, length: 8 });
    write({ text: octal({ value: body.length, length: 12 }), offset: 124, length: 12 });
    write({ text: octal({ value: Math.floor(Date.now() / 1000), length: 12 }), offset: 136, length: 12 });
    write({ text: "        ", offset: 148, length: 8 });
    write({ text: "0", offset: 156, length: 1 });
    write({ text: "ustar\0", offset: 257, length: 6 });
    write({ text: "00", offset: 263, length: 2 });

    const sum = header.reduce((total, byte) => total + byte, 0);

    write({ text: `${sum.toString(8).padStart(6, "0")}\0 `, offset: 148, length: 8 });

    const padded = Math.ceil(body.length / Block) * Block;
    const archive = new Uint8Array(Block + padded + Block * 2);

    archive.set(header, 0);
    archive.set(body, Block);

    return archive;
}
