import { ActionShowInMenu } from "./actions";
import { hasLibraryView } from "./window";

export {
  getCurrentItemIDs,
  getMenuContextItemIDs,
  getMenuContextCollections,
  getItemIDsByKey,
};
export type { MenuContext };

interface CollectionTreeRow {
  ref?: { libraryID?: number };
  isCollection(): boolean;
}

/**
 * The context Zotero.MenuManager passes to menu callbacks
 */
interface MenuContext {
  items?: (Zotero.Item | false)[];
  collectionTreeRows?: CollectionTreeRow[];
  tabType?: string;
  tabID?: string;
  menuElem?: Element;
}

/**
 * IDs of the items being worked on in a main window: the selected items in a
 * library tab, or the selected annotations (else the item) in a reader tab
 * @param win Defaults to the most recently focused main window
 * @param readerID Reader to use instead of the window's selected tab
 */
async function getCurrentItemIDs(
  win: _ZoteroTypes.MainWindow | null = Zotero.getMainWindow(),
  readerID?: string,
): Promise<number[]> {
  if (readerID) {
    const reader = Zotero.Reader._readers.find(
      (r) => r._instanceID === readerID,
    );
    if (!reader) {
      throw new Error(`Reader ${readerID} not found in getCurrentItemIDs()`);
    }
    return getReaderItemIDs(reader);
  }
  const tabs = win?.Zotero_Tabs;
  if (tabs?.selectedType === "reader") {
    const reader = Zotero.Reader.getByTabID(tabs.selectedID);
    if (!reader) {
      throw new Error(
        `Reader of tab ${tabs.selectedID} not found in getCurrentItemIDs()`,
      );
    }
    return getReaderItemIDs(reader);
  }
  if (!hasLibraryView(win)) {
    return [];
  }
  return win!.ZoteroPane.getSelectedItems(true);
}

async function getMenuContextItemIDs(
  type: ActionShowInMenu,
  context: MenuContext,
): Promise<number[]> {
  if (type === "collection") {
    return getCollectionRowsItemIDs(context.collectionTreeRows || []);
  }
  if (type === "tools" && context.tabType === "reader" && context.tabID) {
    const reader = Zotero.Reader.getByTabID(context.tabID);
    if (reader) {
      return getReaderItemIDs(reader);
    }
  }
  return (context.items || [])
    .filter((item): item is Zotero.Item => !!item)
    .map((item) => item.id);
}

function getMenuContextCollections(context: MenuContext) {
  return (context.collectionTreeRows || [])
    .filter((row) => row.isCollection())
    .map((row) => row.ref as unknown as Zotero.Collection);
}

/**
 * Items in the selected collections, or else in the libraries of the selected rows
 */
async function getCollectionRowsItemIDs(rows: CollectionTreeRow[]) {
  const collections = getMenuContextCollections({ collectionTreeRows: rows });
  if (collections.length) {
    return [...new Set(collections.flatMap((c) => c.getChildItems(true)))];
  }
  const libraryIDs = [
    ...new Set(
      rows
        .map((row) => row.ref?.libraryID)
        .filter((id): id is number => typeof id === "number"),
    ),
  ];
  const itemIDs = await Promise.all(
    libraryIDs.map(
      (libraryID) =>
        Zotero.Items.getAll(libraryID, false, false, true) as Promise<number[]>,
    ),
  );
  return itemIDs.flat();
}

function getReaderItemIDs(reader: _ZoteroTypes.ReaderInstance): number[] {
  const annotationKeys =
    // @ts-ignore TODO: update types
    reader._internalReader?._lastView?._selectedAnnotationIDs as
      string[] | undefined;
  if (annotationKeys?.length) {
    return getItemIDsByKey(reader._item.libraryID, ...annotationKeys);
  }
  return [reader._item.id];
}

function getItemIDsByKey(libraryID: number, ...keys: string[]) {
  const itemIDs = [] as number[];
  for (const key of keys) {
    const item = Zotero.Items.getByLibraryAndKey(libraryID, key);
    if (item) {
      itemIDs.push(item.id);
    }
  }
  return itemIDs;
}
