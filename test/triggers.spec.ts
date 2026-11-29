import { config } from "../package.json";
import {
  ActionOperationTypes,
  addAction,
  createItem,
  createSnapshotAttachment,
  getMainWindow,
  pressShortcut,
  settle,
  SHORTCUT,
  waitFor,
  waitForPopupEvent,
} from "./utils";

describe("Triggers", function () {
  it("runs an action on the selected items when its shortcut is pressed", async function () {
    const win = getMainWindow();
    addAction({
      operation: ActionOperationTypes.add,
      data: "shortcut-tag",
      shortcut: SHORTCUT,
    });
    const item = await createItem();
    await win.ZoteroPane.selectItem(item.id);

    pressShortcut(win.document.documentElement);

    await waitFor(() => item.hasTag("shortcut-tag"), "shortcut action");
  });

  it("runs shortcuts once, on the reader's item, in a window with only a reader tab", async function () {
    const item = await createItem();
    const attachment = await createSnapshotAttachment(item);
    const runs: number[] = [];
    (Zotero as any).__actionsTagsTest = runs;
    addAction({
      operation: ActionOperationTypes.script,
      data: `if (item) require("Zotero").__actionsTagsTest.push(item.id);`,
      shortcut: SHORTCUT,
    });

    // zotero-types doesn't have Zotero 11's openMainWindow() args yet
    const win = (Zotero as any).openMainWindow({
      readerTabState: { itemID: attachment.id },
    }) as unknown as _ZoteroTypes.MainWindow;
    try {
      let reader: _ZoteroTypes.ReaderInstance | undefined;
      await waitFor(
        () =>
          !!(reader = Zotero.Reader._readers.find((r) => r._window === win)),
        "reader in the new window",
        15000,
      );
      await reader!._initPromise;
      assert.notOk(
        (win.ZoteroPane as any).libraryView,
        "window has no library view",
      );
      // The toolkit adds the reader's key listener after it renders
      await settle();

      pressShortcut(win.document.documentElement);
      await waitFor(() => runs.length >= 1, "shortcut outside the reader");

      pressShortcut(reader!._iframeWindow!.document.documentElement);
      await waitFor(() => runs.length >= 2, "shortcut inside the reader");

      await settle();
      assert.deepEqual(runs, [attachment.id, attachment.id]);
    } finally {
      win.close();
      delete (Zotero as any).__actionsTagsTest;
    }
  });

  it("runs an action on the selected items from the item context menu", async function () {
    const win = getMainWindow();
    addAction({
      operation: ActionOperationTypes.add,
      data: "menu-tag",
      menu: "Menu Test Action",
    });
    const item = await createItem();
    await win.ZoteroPane.selectItem(item.id);

    const popup = win.document.querySelector("#zotero-itemmenu")!;
    const shown = waitForPopupEvent(popup, "popupshown");
    win.ZoteroPane.onItemsContextMenuOpen(
      new win.MouseEvent("contextmenu"),
      0,
      0,
    );
    await shown;

    try {
      const submenu = popup.querySelector(
        `menu[data-l10n-id="${config.addonRef}-menupopup-menu"]`,
      ) as XULMenuElement | null;
      assert.ok(submenu, "plugin submenu is in the item context menu");
      const subPopup = submenu!.querySelector("menupopup")!;
      const subShown = waitForPopupEvent(subPopup, "popupshown");
      submenu!.openMenu(true);
      await subShown;

      const menuitems = subPopup.querySelectorAll(
        "menuitem",
      ) as unknown as XULElement[];
      const menuitem = Array.from(menuitems).find((elem) =>
        elem.dataset.l10nArgs?.includes("Menu Test Action"),
      );
      assert.ok(menuitem, "action is in the submenu");
      menuitem!.doCommand();
    } finally {
      (popup as XULPopupElement).hidePopup();
    }

    await waitFor(() => item.hasTag("menu-tag"), "menu action");
  });
});
