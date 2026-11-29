import { getCurrentItemIDs } from "../utils/items";

export { initShortcuts };

function initShortcuts() {
  ztoolkit.Keyboard.register(async (ev, options) => {
    ztoolkit.log(options.keyboard?.getLocalized());
    // Do nothing if the keyboard shortcut is not set or is "accel,A"
    // "accel,A" is the default keyboard shortcut for selecting all items
    // https://github.com/windingwind/zotero-actions-tags/issues/315
    if (
      !options.keyboard ||
      options.keyboard.equals("accel,A") ||
      ["input", "textarea", "select", "search-textbox", "textbox"].includes(
        (ev.target as HTMLElement)?.localName.toLowerCase(),
      )
    )
      return;
    ztoolkit.log("triggered", options.keyboard.getLocalized(), ev);

    const itemIDs = await getShortcutItemIDs(ev);
    // Trigger action for multiple items
    await addon.api.actionManager.dispatchActionByShortcut(options.keyboard, {
      itemIDs,
    });
    // Trigger action for each item
    for (const itemID of itemIDs) {
      await addon.api.actionManager.dispatchActionByShortcut(options.keyboard, {
        itemID,
      });
    }
  });
}

/**
 * Items in the window the key was pressed in, which isn't necessarily the
 * most recently focused main window
 */
function getShortcutItemIDs(ev: KeyboardEvent) {
  const target = ev.target as Node | null;
  const doc = target?.ownerDocument ?? (target as Document | null);
  // Readers are in iframes, so go up to their main window
  const win = (doc?.defaultView as any)?.browsingContext?.topChromeWindow as
    _ZoteroTypes.MainWindow | undefined;
  if (!win) {
    return getCurrentItemIDs();
  }
  if (win.Zotero_Tabs) {
    return getCurrentItemIDs(win);
  }
  // A Zotero 10 reader window
  const reader = Zotero.Reader._readers.find((r) => r._window === win);
  return reader
    ? getCurrentItemIDs(null, reader._instanceID)
    : getCurrentItemIDs();
}
