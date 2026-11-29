import type Addon from "../src/addon";
import { config } from "../package.json";
import {
  ActionData,
  ActionEventTypes,
  ActionOperationTypes,
} from "../src/utils/actions";

export { ActionEventTypes, ActionOperationTypes };

export function getPlugin() {
  return (Zotero as any)[config.addonInstance] as Addon;
}

export function getMainWindow() {
  return Zotero.getMainWindow() as _ZoteroTypes.MainWindow;
}

const addedActions: string[] = [];

/**
 * Add an action that's removed after the current test
 */
export function addAction(action: Partial<ActionData>) {
  const key = getPlugin().api.actionManager.updateAction({
    event: ActionEventTypes.none,
    operation: ActionOperationTypes.none,
    data: "",
    enabled: true,
    ...action,
  });
  addedActions.push(key);
  return key;
}

afterEach(function () {
  for (const key of addedActions.splice(0)) {
    getPlugin().api.actionManager.deleteAction(key);
  }
});

/**
 * Create an item and wait for the default createItem action, so that its save
 * doesn't race with the test's changes
 */
export async function createItem() {
  const item = new Zotero.Item("book");
  item.setField("title", "Actions and Tags test item");
  await item.saveTx();
  await waitFor(() => item.hasTag("/unread"), "default createItem action");
  return item;
}

export async function createSnapshotAttachment(parentItem: Zotero.Item) {
  const file = Zotero.getTempDirectory();
  file.append(`actions-tags-test-${Zotero.Utilities.randomString()}.html`);
  await Zotero.File.putContentsAsync(file, "<html><body>Test</body></html>");
  return Zotero.Attachments.importFromFile({
    file,
    parentItemID: parentItem.id,
  });
}

export const SHORTCUT = "accel,alt,shift,j";

/**
 * Press SHORTCUT with the given element as the target
 */
export function pressShortcut(target: Element) {
  const win = target.ownerDocument!.defaultView! as Window & typeof globalThis;
  const init = {
    key: "J",
    [Zotero.isMac ? "metaKey" : "ctrlKey"]: true,
    altKey: true,
    shiftKey: true,
    bubbles: true,
  };
  target.dispatchEvent(new win.KeyboardEvent("keydown", init));
  target.dispatchEvent(new win.KeyboardEvent("keyup", init));
}

export async function waitFor(
  condition: () => boolean | Promise<boolean>,
  message: string,
  timeout = 5000,
) {
  const start = Date.now();
  while (!(await condition())) {
    if (Date.now() - start > timeout) {
      throw new Error(`Timed out waiting for: ${message}`);
    }
    await Zotero.Promise.delay(50);
  }
}

/**
 * Give event handlers that shouldn't run time to do so anyway
 */
export function settle() {
  return Zotero.Promise.delay(500);
}

export function waitForPopupEvent(popup: Element, type: string) {
  return new Promise<void>((resolve) =>
    popup.addEventListener(type, () => resolve(), { once: true }),
  );
}
