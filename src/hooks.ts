import { config, homepage } from "../package.json";
import { getString, initLocale } from "./utils/locale";
import { initPrefPane } from "./modules/preferenceWindow";
import { ActionArgs, ActionEventTypes, initActions } from "./utils/actions";
import { initNotifierObserver } from "./modules/notify";
import { initShortcuts } from "./modules/shortcuts";
import {
  buildItemMenu,
  initItemMenus,
  unregisterItemMenus,
  updateItemMenus,
  initReaderAnnotationMenu,
  initReaderMenu,
} from "./modules/menu";
import { editAction } from "./modules/edit";
import { exportToFile, importFromFile } from "./modules/backup";
import { hasLoadedLibraryView, insertMainWindowFTL } from "./utils/window";

async function onStartup() {
  await Promise.all([
    Zotero.initializationPromise,
    Zotero.unlockPromise,
    Zotero.uiReadyPromise,
  ]);

  // TODO: Remove this after zotero#3387 is merged
  if (__env__ === "development") {
    // Keep in sync with the scripts/startup.mjs
    const loadDevToolWhen = `Plugin ${config.addonID} startup`;
    ztoolkit.log(loadDevToolWhen);
  }

  initLocale();

  initActions();

  initNotifierObserver();

  Zotero.PreferencePanes.register({
    pluginID: config.addonID,
    src: rootURI + "content/preferences.xhtml",
    scripts: [rootURI + "content/preferences.js"],
    label: getString("prefs-title"),
    helpURL: homepage,
    image: rootURI + "content/icons/favicon.png",
  });

  initShortcuts();

  initItemMenus();

  initReaderMenu();

  initReaderAnnotationMenu();

  addon.data.initialized = true;

  // Zotero only calls onMainWindowLoad for windows opened after startup.
  for (const win of Zotero.getMainWindows()) {
    insertMainWindowFTL(win);
  }
  // Zotero calls onMainWindowLoad for the other windows once a library view
  // loads in them, e.g., when a library tab opens in a reader-only window
  void runLifecycleActions(ActionEventTypes.programStartup, {}).then(() =>
    Promise.all(
      Zotero.getMainWindows()
        .filter((win) => hasLoadedLibraryView(win))
        .map((win) =>
          runLifecycleActions(ActionEventTypes.mainWindowLoad, { window: win }),
        ),
    ),
  );
}

// Zotero awaits the window hooks serially across plugins, so never reject.
function runLifecycleActions(
  eventType: ActionEventTypes,
  data: Omit<ActionArgs, "triggerType">,
): Promise<void> {
  return addon.api.actionManager
    .dispatchActionByEvent(eventType, data)
    .catch((e) => Zotero.logError(e));
}

async function onMainWindowLoad(win: Window): Promise<void> {
  insertMainWindowFTL(win);
  void runLifecycleActions(ActionEventTypes.mainWindowLoad, { window: win });
}

async function onMainWindowUnload(win: Window): Promise<void> {
  void runLifecycleActions(ActionEventTypes.mainWindowUnload, { window: win });
}

function onShutdown(): void {
  unregisterItemMenus();
  for (const win of Zotero.getMainWindows()) {
    win.document
      .querySelector(`link[href="${config.addonRef}-mainWindow.ftl"]`)
      ?.remove();
  }
  ztoolkit.unregisterAll();
  // Remove addon object
  addon.data.alive = false;
  // @ts-ignore - plugin instance
  delete Zotero[config.addonInstance];
}

/**
 * This function is just an example of dispatcher for Preference UI events.
 * Any operations should be placed in a function to keep this funcion clear.
 * @param type event type
 * @param data event data
 */
async function onPrefsEvent(type: string, data: { [key: string]: any }) {
  switch (type) {
    case "load":
      initPrefPane(data.window);
      break;
    default:
      return;
  }
}

async function onMenuEvent(
  type: "showing" | "update",
  data?: { [key: string]: any },
) {
  switch (type) {
    case "showing":
      buildItemMenu(data?.window, data?.target, data?.extraData);
      break;
    case "update":
      updateItemMenus();
      break;
    default:
      return;
  }
}

// Add your hooks here. For element click, etc.
// Keep in mind hooks only do dispatch. Don't add code that does real jobs in hooks.
// Otherwise the code would be hard to read and maintian.

export default {
  onStartup,
  onShutdown,
  onMainWindowLoad,
  onMainWindowUnload,
  onPrefsEvent,
  onMenuEvent,
  onActionEdit: editAction,
  onActionExport: exportToFile,
  onActionImport: importFromFile,
};
