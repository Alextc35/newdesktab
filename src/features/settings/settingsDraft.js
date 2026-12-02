import {
  normalizeBookmarkDragMode,
  normalizeBookmarkResizeMode,
  normalizeWindowResizeMode
} from '../../domain/settings/gridInteractionModes.js';
import { normalizeInterfaceTheme } from '../../domain/settings/interfacePreferences.js';
import { normalizeRecycleBinRetentionDays } from '../../domain/settings/recycleBinRetention.js';
import { normalizeKeyboardShortcuts } from '../../shared/keyboard/keyboardShortcuts.js';
import { getSettings } from '../../state/appStore.js';
import { DEFAULT_FOLDER_STYLE } from '../../domain/folders/folderDefaults.js';
import { normalizeFolderPreset } from '../../domain/folders/folderModel.js';
import { mergeChanges } from '../../shared/data/mergeChanges.js';

/**
 * Draft theme state used while the settings modal is open.
 */
let draftTheme = null;

/**
 * Draft language state used while the settings modal is open.
 */
let draftLanguage = null;
let draftInterfaceTheme = null;
let draftShowRecycleBin = null;
let draftShowLauncher = null;
let draftShowWorkspaceToolbar = null;
let draftRecycleBinRetentionDays = null;
let draftWindowResizeMode = null;

/**
 * Draft bookmark default state used while the settings modal is open.
 */
let draftBookmarkDefault = null;

/** Named appearance presets edited alongside the default bookmark appearance. */
let draftBookmarkPresets = null;
let draftFolderDefault = null;
let draftFolderPresets = null;

/** Drag collision behavior selected for bookmarks. */
let draftBookmarkDragMode = null;

/** Resize feedback behavior selected for bookmarks and folders. */
let draftBookmarkResizeMode = null;

/** Customizable global keyboard shortcuts. */
let draftKeyboardShortcuts = null;

/**
 * Per-device persistence mode selected in the settings modal.
 * @type {'local'|'sync'|null}
 */
let draftStorageMode = null;

/**
 * Snapshot of the original settings when the modal was opened.
 * Used for change detection and restore flows.
 */
let initialSnapshot = null;
/** An explicit settings reset replaces values received since the modal opened. */
let draftSettingsReplaced = false;

/* ==================================================
   INIT
================================================== */

/**
 * Initializes the draft state from the current persisted settings.
 *
 * This creates an isolated working copy for the settings modal,
 * allowing the user to edit values without immediately saving them.
 *
 * @param {Object} settings
 * @param {'local'|'sync'} storageMode
 */
export function initDraft(settings, storageMode) {
  draftSettingsReplaced = false;
  initialSnapshot = structuredClone(settings);
  initialSnapshot.storageMode = storageMode;

  draftTheme = structuredClone(settings.theme);
  draftLanguage = settings.language;
  draftInterfaceTheme = normalizeInterfaceTheme(settings.interfaceTheme);
  draftShowRecycleBin = settings.showRecycleBin !== false;
  draftShowLauncher = settings.showLauncher !== false;
  draftShowWorkspaceToolbar = settings.showWorkspaceToolbar !== false;
  draftRecycleBinRetentionDays = normalizeRecycleBinRetentionDays(settings.recycleBinRetentionDays);
  draftWindowResizeMode = normalizeWindowResizeMode(settings.windowResizeMode);
  draftBookmarkDefault = structuredClone(settings.bookmarkDefault);
  draftBookmarkPresets = structuredClone(settings.bookmarkPresets ?? []);
  draftFolderDefault = normalizeFolderPreset(settings.folderDefault);
  draftFolderPresets = structuredClone(settings.folderPresets ?? []);
  draftBookmarkDragMode = normalizeBookmarkDragMode(settings.bookmarkDragMode);
  draftBookmarkResizeMode = normalizeBookmarkResizeMode(settings.bookmarkResizeMode);
  draftKeyboardShortcuts = normalizeKeyboardShortcuts(settings.keyboardShortcuts);
  draftStorageMode = storageMode;
}

/**
 * Clears all draft state and the initial snapshot.
 *
 * This is typically called after saving or fully cancelling the modal.
 */
export function resetState() {
  draftSettingsReplaced = false;
  draftTheme = null;
  draftLanguage = null;
  draftInterfaceTheme = null;
  draftShowRecycleBin = null;
  draftShowLauncher = null;
  draftShowWorkspaceToolbar = null;
  draftRecycleBinRetentionDays = null;
  draftWindowResizeMode = null;
  draftBookmarkDefault = null;
  draftBookmarkPresets = null;
  draftFolderDefault = null;
  draftFolderPresets = null;
  draftBookmarkDragMode = null;
  draftBookmarkResizeMode = null;
  draftKeyboardShortcuts = null;
  draftStorageMode = null;
  initialSnapshot = null;
}

/* ==================================================
   GETTERS
================================================== */

/**
 * Returns the current draft theme object.
 *
 * @returns {Object|null}
 */
export function getDraftTheme() {
  return draftTheme;
}

/**
 * Returns the current draft interface appearance.
 *
 * @returns {string|null}
 */
export function getDraftInterfaceTheme() {
  return draftInterfaceTheme;
}

export function setDraftInterfaceTheme(value) {
  draftInterfaceTheme = normalizeInterfaceTheme(value);
}

export function getDraftShowRecycleBin() {
  return draftShowRecycleBin ?? (getSettings().showRecycleBin !== false);
}

export function setDraftShowRecycleBin(value) {
  draftShowRecycleBin = value === true;
}

export function getDraftShowLauncher() {
  return draftShowLauncher ?? (getSettings().showLauncher !== false);
}

export function setDraftShowLauncher(value) {
  draftShowLauncher = value === true;
}

export function getDraftShowWorkspaceToolbar() {
  return draftShowWorkspaceToolbar ?? (getSettings().showWorkspaceToolbar !== false);
}

export function setDraftShowWorkspaceToolbar(value) {
  draftShowWorkspaceToolbar = value === true;
}

export function getDraftRecycleBinRetentionDays() {
  return normalizeRecycleBinRetentionDays(
    draftRecycleBinRetentionDays ?? getSettings().recycleBinRetentionDays
  );
}

export function setDraftRecycleBinRetentionDays(value) {
  draftRecycleBinRetentionDays = normalizeRecycleBinRetentionDays(value);
}

export function getDraftWindowResizeMode() {
  return normalizeWindowResizeMode(draftWindowResizeMode ?? getSettings().windowResizeMode);
}

export function setDraftWindowResizeMode(value) {
  draftWindowResizeMode = normalizeWindowResizeMode(value);
}

/** Returns the draft language preference, including the automatic option. */
export function getDraftLanguage() {
  return draftLanguage;
}

/**
 * Returns the current draft bookmark default object.
 *
 * Falls back to persisted settings if the draft has not been initialized yet.
 *
 * @returns {Object}
 */
export function getDraftBookmarkDefault() {
  return draftBookmarkDefault ?? getSettings().bookmarkDefault;
}

export function getDraftBookmarkPresets() {
  return draftBookmarkPresets ?? getSettings().bookmarkPresets ?? [];
}

export function getDraftFolderDefault() {
  return draftFolderDefault ?? getSettings().folderDefault ?? DEFAULT_FOLDER_STYLE;
}

export function getDraftFolderPresets() {
  return draftFolderPresets ?? getSettings().folderPresets ?? [];
}

export function getDraftBookmarkDragMode() {
  return draftBookmarkDragMode
    ?? normalizeBookmarkDragMode(getSettings().bookmarkDragMode);
}

export function getDraftBookmarkResizeMode() {
  return draftBookmarkResizeMode
    ?? normalizeBookmarkResizeMode(getSettings().bookmarkResizeMode);
}

export function getDraftKeyboardShortcuts() {
  return draftKeyboardShortcuts
    ?? normalizeKeyboardShortcuts(getSettings().keyboardShortcuts);
}

/**
 * Returns the selected per-device persistence mode.
 *
 * @returns {'local'|'sync'|null}
 */
export function getDraftStorageMode() {
  return draftStorageMode;
}

/**
 * Returns the original settings snapshot captured when the modal opened.
 *
 * @returns {Object|null}
 */
export function getInitialSnapshot() {
  return initialSnapshot;
}

/* ==================================================
   SETTERS (granular)
================================================== */

/**
 * Updates the draft language value.
 *
 * @param {string} language
 */
export function setDraftLanguage(language) {
  draftLanguage = language;
}

/**
 * Reconciles a storage-mode change that was already applied outside the normal
 * settings save flow, while preserving every other draft edit.
 */
export function reconcileDraftStorageMode(storageMode) {
  draftStorageMode = storageMode;
  if (initialSnapshot) initialSnapshot.storageMode = storageMode;
}

export function setDraftBookmarkDragMode(mode) {
  draftBookmarkDragMode = normalizeBookmarkDragMode(mode);
}

export function setDraftBookmarkResizeMode(mode) {
  draftBookmarkResizeMode = normalizeBookmarkResizeMode(mode);
}

export function setDraftKeyboardShortcut(action, shortcut) {
  if (!draftKeyboardShortcuts || !Object.hasOwn(draftKeyboardShortcuts, action)) return;
  draftKeyboardShortcuts = {
    ...draftKeyboardShortcuts,
    [action]: shortcut
  };
}

/**
 * Updates a single field inside the draft theme object.
 *
 * Does nothing if the draft theme has not been initialized yet.
 *
 * @param {string} key
 * @param {*} value
 */
export function setDraftThemeValue(key, value) {
  if (!draftTheme) return;
  draftTheme[key] = value;
}

/* ==================================================
   FULL REPLACEMENTS (for resets)
================================================== */

/**
 * Replaces the entire draft theme object.
 *
 * @param {Object} newTheme
 */
export function replaceDraftTheme(newTheme) {
  draftTheme = structuredClone(newTheme);
}

/**
 * Commits the bookmark default that was persisted independently of the
 * settings modal's other draft changes.
 *
 * @param {Object} newBookmarkDefault
 */
export function commitDraftBookmarkDefault(newBookmarkDefault) {
  draftBookmarkDefault = structuredClone(newBookmarkDefault);
  if (initialSnapshot) {
    initialSnapshot.bookmarkDefault = structuredClone(newBookmarkDefault);
  }
}

export function replaceDraftBookmarkPresets(presets) {
  draftBookmarkPresets = structuredClone(presets);
}

/** Commits the independently saved folder default without committing other drafts. */
export function commitDraftFolderDefault(preset) {
  draftFolderDefault = normalizeFolderPreset(preset);
  if (initialSnapshot) initialSnapshot.folderDefault = structuredClone(draftFolderDefault);
}

export function replaceDraftFolderPresets(presets) {
  draftFolderPresets = structuredClone(presets);
}

export function replaceDraftKeyboardShortcuts(shortcuts) {
  draftKeyboardShortcuts = normalizeKeyboardShortcuts(shortcuts);
}

/** Replaces every editable settings draft while preserving the storage choice. */
export function replaceDraftSettings(settings) {
  draftSettingsReplaced = true;
  draftTheme = structuredClone(settings.theme);
  draftLanguage = settings.language;
  draftInterfaceTheme = normalizeInterfaceTheme(settings.interfaceTheme);
  draftShowRecycleBin = settings.showRecycleBin !== false;
  draftShowLauncher = settings.showLauncher !== false;
  draftShowWorkspaceToolbar = settings.showWorkspaceToolbar !== false;
  draftRecycleBinRetentionDays = normalizeRecycleBinRetentionDays(settings.recycleBinRetentionDays);
  draftWindowResizeMode = normalizeWindowResizeMode(settings.windowResizeMode);
  draftBookmarkDefault = structuredClone(settings.bookmarkDefault);
  draftBookmarkPresets = structuredClone(settings.bookmarkPresets ?? []);
  draftFolderDefault = normalizeFolderPreset(settings.folderDefault);
  draftFolderPresets = structuredClone(settings.folderPresets ?? []);
  draftBookmarkDragMode = normalizeBookmarkDragMode(settings.bookmarkDragMode);
  draftBookmarkResizeMode = normalizeBookmarkResizeMode(settings.bookmarkResizeMode);
  draftKeyboardShortcuts = normalizeKeyboardShortcuts(settings.keyboardShortcuts);
}

/* ==================================================
   CHANGE DETECTION
================================================== */

/**
 * Returns whether the current draft differs from the initial snapshot.
 *
 * Compared sections:
 * - storage mode
 * - language
 * - theme
 * - bookmark default
 * - named bookmark presets
 *
 * @returns {boolean}
 */
export function hasChanges() {
  if (!initialSnapshot) return false;
  if (draftSettingsReplaced) return true;

  const draftComparable = {
    storageMode: draftStorageMode,
    language: draftLanguage,
    interfaceTheme: draftInterfaceTheme,
    showRecycleBin: draftShowRecycleBin,
    showLauncher: draftShowLauncher,
    showWorkspaceToolbar: draftShowWorkspaceToolbar,
    recycleBinRetentionDays: draftRecycleBinRetentionDays,
    windowResizeMode: draftWindowResizeMode,
    theme: draftTheme,
    bookmarkDragMode: draftBookmarkDragMode,
    bookmarkResizeMode: draftBookmarkResizeMode,
    keyboardShortcuts: draftKeyboardShortcuts,
    bookmarkDefault: draftBookmarkDefault,
    bookmarkPresets: draftBookmarkPresets,
    folderDefault: draftFolderDefault,
    folderPresets: draftFolderPresets
  };
  const initialComparable = {
    storageMode: initialSnapshot.storageMode,
    language: initialSnapshot.language,
    interfaceTheme: normalizeInterfaceTheme(initialSnapshot.interfaceTheme),
    showRecycleBin: initialSnapshot.showRecycleBin !== false,
    showLauncher: initialSnapshot.showLauncher !== false,
    showWorkspaceToolbar: initialSnapshot.showWorkspaceToolbar !== false,
    recycleBinRetentionDays: normalizeRecycleBinRetentionDays(initialSnapshot.recycleBinRetentionDays),
    windowResizeMode: normalizeWindowResizeMode(initialSnapshot.windowResizeMode),
    theme: initialSnapshot.theme,
    bookmarkDragMode: normalizeBookmarkDragMode(initialSnapshot.bookmarkDragMode),
    bookmarkResizeMode: normalizeBookmarkResizeMode(initialSnapshot.bookmarkResizeMode),
    keyboardShortcuts: normalizeKeyboardShortcuts(initialSnapshot.keyboardShortcuts),
    bookmarkDefault: initialSnapshot.bookmarkDefault,
    bookmarkPresets: initialSnapshot.bookmarkPresets ?? [],
    folderDefault: normalizeFolderPreset(initialSnapshot.folderDefault),
    folderPresets: initialSnapshot.folderPresets ?? []
  };

  return JSON.stringify(draftComparable) !== JSON.stringify(initialComparable);
}

/* ==================================================
   FINAL BUILDER (SAVE)
================================================== */

/**
 * Builds the final settings object to persist.
 *
 * The returned object is fully cloned where needed
 * to avoid leaking draft references.
 *
 * @returns {Settings}
 */
export function buildNewSettings() {
  const currentSettings = getSettings();
  // Settings may remain open while another tab or device updates folder styles.
  // Reapply only this draft's changes to those latest appearance values.
  const folderAppearance = draftSettingsReplaced ? {
    folderDefault: normalizeFolderPreset(draftFolderDefault),
    folderPresets: structuredClone(draftFolderPresets ?? [])
  } : mergeChanges({
    folderDefault: normalizeFolderPreset(initialSnapshot?.folderDefault),
    folderPresets: initialSnapshot?.folderPresets ?? []
  }, {
    folderDefault: normalizeFolderPreset(draftFolderDefault),
    folderPresets: draftFolderPresets ?? []
  }, {
    folderDefault: normalizeFolderPreset(currentSettings.folderDefault),
    folderPresets: currentSettings.folderPresets ?? []
  });
  return {
    language: draftLanguage,
    interfaceTheme: draftInterfaceTheme,
    showRecycleBin: draftShowRecycleBin,
    showLauncher: draftShowLauncher,
    showWorkspaceToolbar: draftShowWorkspaceToolbar,
    recycleBinRetentionDays: draftRecycleBinRetentionDays,
    windowResizeMode: draftWindowResizeMode,
    theme: structuredClone(draftTheme),
    bookmarkDragMode: draftBookmarkDragMode,
    bookmarkResizeMode: draftBookmarkResizeMode,
    keyboardShortcuts: structuredClone(draftKeyboardShortcuts),
    bookmarkDefault: structuredClone(draftBookmarkDefault),
    bookmarkPresets: structuredClone(draftBookmarkPresets),
    ...folderAppearance,
    bookmarkGroups: structuredClone(currentSettings.bookmarkGroups ?? []),
    mainWorkspace: structuredClone(currentSettings.mainWorkspace ?? {
      name: null,
      backgroundImageUrl: null,
      backgroundImageLocal: null,
      backgroundImageSource: 'url',
      backgroundImageUrlLocked: false
    }),
    activeBookmarkGroupId: currentSettings.activeBookmarkGroupId ?? null
  };
}
