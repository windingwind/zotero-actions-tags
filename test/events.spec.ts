import {
  ActionEventTypes,
  ActionOperationTypes,
  addAction,
  createItem,
  createSnapshotAttachment,
  getMainWindow,
  settle,
  waitFor,
} from "./utils";

describe("Event actions", function () {
  it("runs enabled createItem actions, including the default /unread one", async function () {
    addAction({
      event: ActionEventTypes.createItem,
      operation: ActionOperationTypes.add,
      data: "disabled-tag",
      enabled: false,
    });
    // Added after the disabled action, so it runs after it would have
    addAction({
      event: ActionEventTypes.createItem,
      operation: ActionOperationTypes.add,
      data: "enabled-tag",
    });

    const item = await createItem();

    await waitFor(() => item.hasTag("enabled-tag"), "createItem action");
    assert.isTrue(item.hasTag("/unread"));
    assert.isFalse(item.hasTag("disabled-tag"));
  });

  it("runs the default closeTab action when a reader tab closes, not when it unloads", async function () {
    const win = getMainWindow();
    const item = await createItem();

    const attachment = await createSnapshotAttachment(item);
    const reader = await Zotero.Reader.open(attachment.id, undefined, {
      window: win,
    } as any);
    assert.ok(reader, "reader opened");
    await reader!._initPromise;
    const tabID = reader!.tabID;

    win.Zotero_Tabs.select("zotero-pane");
    win.Zotero_Tabs.unload(tabID);
    await settle();
    assert.isTrue(item.hasTag("/unread"), "unloading isn't closing");

    win.Zotero_Tabs.close(tabID);
    await waitFor(() => !item.hasTag("/unread"), "closeTab action");
  });

  it("runs mainWindowLoad and mainWindowUnload actions with the window", async function () {
    const calls: [string, Window][] = [];
    (Zotero as any).__actionsTagsTest = calls;
    addAction({
      event: ActionEventTypes.mainWindowLoad,
      operation: ActionOperationTypes.script,
      data: `require("Zotero").__actionsTagsTest.push(["load", window]);`,
    });
    addAction({
      event: ActionEventTypes.mainWindowUnload,
      operation: ActionOperationTypes.script,
      data: `require("Zotero").__actionsTagsTest.push(["unload", window]);`,
    });

    try {
      const win = Zotero.openMainWindow() as unknown as Window;
      await waitFor(
        () => calls.some(([type, w]) => type === "load" && w === win),
        "mainWindowLoad action",
        15000,
      );
      win.close();
      await waitFor(
        () => calls.some(([type, w]) => type === "unload" && w === win),
        "mainWindowUnload action",
      );
      assert.lengthOf(calls, 2);
    } finally {
      delete (Zotero as any).__actionsTagsTest;
    }
  });
});
