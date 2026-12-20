/**
 * Opens the tab an OAuth sign-in will go in. It has to open in the click
 * itself (a tab opened after a request is taken for a pop-up and blocked),
 * so it opens blank and is pointed at the server's page once that is known.
 */
export default function openSignInTab() {
    const tab = window.open("", "_blank");

    return {
        go: (url: string) => {
            if (tab) tab.location.href = url;
            // Pop-ups blocked: sign in in this tab instead.
            else window.location.href = url;
        },
        close: () => tab?.close(),
    };
}
