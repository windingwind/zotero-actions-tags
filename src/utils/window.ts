import { config } from "../../package.json";

export {
  isWindowAlive,
  closeWindow,
  hasLibraryView,
  hasLoadedLibraryView,
  insertMainWindowFTL,
};

/**
 * Check if the window is alive.
 * Useful to prevent opening duplicate windows.
 * @param win
 */
function isWindowAlive(win?: Window) {
  return win && !Components.utils.isDeadWrapper(win) && !win.closed;
}

function closeWindow(win: Window) {
  if (isWindowAlive(win)) {
    win.close();
  }
}

/**
 * Whether a main window shows a library. Since Zotero 11 all of a window's
 * library tabs can be closed; before that, every main window had one.
 */
function hasLibraryView(win?: Window | null) {
  const pane = (win as _ZoteroTypes.MainWindow | undefined)?.ZoteroPane;
  if (!pane) {
    return false;
  }
  return !("libraryView" in pane) || !!(pane as any).libraryView;
}

/**
 * Whether Zotero has already called onMainWindowLoad for a window, which it
 * does once a library view in it finishes loading. Zotero calls it again for
 * other windows when one does.
 */
function hasLoadedLibraryView(win?: Window | null) {
  const pane = (win as _ZoteroTypes.MainWindow | undefined)?.ZoteroPane;
  if (!pane) {
    return false;
  }
  if (!("libraryViews" in pane)) {
    return true;
  }
  return ((pane as any).libraryViews as { loaded?: boolean }[]).some(
    (view) => view.loaded,
  );
}

function insertMainWindowFTL(win?: Window | null) {
  // Make the menu l10n strings available to Zotero.MenuManager menus
  // @ts-ignore - MozXULElement is not typed
  win?.MozXULElement?.insertFTLIfNeeded(`${config.addonRef}-mainWindow.ftl`);
}
