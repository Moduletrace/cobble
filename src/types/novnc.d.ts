/**
 * The part of noVNC's client (`@novnc/novnc`, which ships no types) the
 * app uses for an SSH computer's screen (`SshDesktop`).
 */
declare module "@novnc/novnc/lib/rfb" {
    export default class RFB extends EventTarget {
        constructor(target: HTMLElement, url: string, options?: { shared?: boolean; credentials?: { password?: string } });
        scaleViewport: boolean;
        resizeSession: boolean;
        clipViewport: boolean;
        focusOnClick: boolean;
        background: string;
        qualityLevel: number;
        compressionLevel: number;
        disconnect(): void;
        focus(): void;
        clipboardPasteFrom(text: string): void;
        sendKey(keysym: number, code: string | null, down?: boolean): void;
    }
}
