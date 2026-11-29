// Replaces an inline onload attribute, which Zotero 11's chrome CSP will block.
// The pane's 'load' event doesn't bubble, so catch it on the way down.
document.addEventListener(
  "load",
  function onPaneLoad(event) {
    if (event.target.id !== "__addonRef__-container") {
      return;
    }
    document.removeEventListener("load", onPaneLoad, true);
    Zotero.__addonInstance__.hooks.onPrefsEvent("load", { window });
  },
  true,
);
