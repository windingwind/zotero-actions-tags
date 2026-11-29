export { recordTabStatus, getClosedItemIDs };

function getReaderTabs() {
  const readerTabs: { windowID?: string; tabID: string; itemID: number }[] = [];
  for (const win of Zotero.getMainWindows()) {
    const tabs = win.Zotero_Tabs;
    if (!tabs) {
      continue;
    }
    for (const tab of tabs._tabs) {
      // Includes unloaded reader tabs ('reader-unloaded')
      if (tab.type.startsWith("reader") && tab.data?.itemID) {
        readerTabs.push({
          windowID: (tabs as any)._windowID,
          tabID: tab.id,
          itemID: tab.data.itemID,
        });
      }
    }
  }
  return readerTabs;
}

function recordTabStatus() {
  addon.data.tabStatus.clear();
  for (const { tabID, itemID } of getReaderTabs()) {
    addon.data.tabStatus.set(tabID, itemID);
  }
}

/**
 * Items whose reader tabs were closed, leaving out tabs that only went away
 * to be unloaded or moved to another window
 */
async function getClosedItemIDs(
  tabIDs: string[],
  extraData?: { [tabID: string]: { windowID?: string } },
) {
  // Unloading closes a tab and re-adds it with the same id right after the
  // 'close' notification is sent, and moving re-adds it in the other window
  // before closing it here
  await Zotero.Promise.delay(0);
  const openTabs = getReaderTabs();
  const itemIDs: number[] = [];
  for (const tabID of tabIDs) {
    const itemID = addon.data.tabStatus.get(tabID);
    if (!itemID) {
      continue;
    }
    const sourceWindowID = extraData?.[tabID]?.windowID;
    const stillOpen = openTabs.some(
      (tab) =>
        tab.tabID === tabID ||
        (sourceWindowID &&
          tab.windowID !== sourceWindowID &&
          tab.itemID === itemID),
    );
    if (!stillOpen) {
      itemIDs.push(itemID);
    }
  }
  return itemIDs;
}
