import assert from 'node:assert/strict';
import test from 'node:test';

const storedData = {};
const createArea = () => ({
  QUOTA_BYTES: 102400,
  get(keys, callback) {
    const requested = keys === null ? Object.keys(storedData) : (Array.isArray(keys) ? keys : [keys]);
    callback(Object.fromEntries(
      requested.filter(key => Object.hasOwn(storedData, key)).map(key => [key, storedData[key]])
    ));
  },
  set(items, callback) {
    Object.assign(storedData, structuredClone(items));
    callback?.();
  },
  remove(keys, callback) {
    for (const key of (Array.isArray(keys) ? keys : [keys])) delete storedData[key];
    callback?.();
  }
});

globalThis.chrome = {
  runtime: {
    lastError: null,
    getManifest: () => ({ version: '0.19.0' })
  },
  storage: {
    local: createArea(),
    sync: createArea(),
    onChanged: { addListener() {} }
  }
};

const { DEFAULT_RECYCLE_BIN } = await import('../src/domain/recycle-bin/recycleBinDefaults.js');
const { DEFAULT_SETTINGS } = await import('../src/domain/settings/settingsDefaults.js');
const { updateSettings } = await import('../src/features/settings/settingsActions.js');
const { getState, hydrateStore, setState } = await import('../src/state/appStore.js');
const {
  buildNewSettings,
  hasChanges,
  initDraft,
  replaceDraftFolderPresets,
  replaceDraftSettings,
  resetState,
  setDraftInterfaceTheme
} = await import('../src/features/settings/settingsDraft.js');
const { normalizeFolderPreset } = await import('../src/domain/folders/folderModel.js');

await hydrateStore();

test('settings action merges partial values without replacing unrelated settings', async () => {
  await setState({ data: { settings: structuredClone(DEFAULT_SETTINGS) } });

  const updated = await updateSettings({ language: 'es' });

  assert.equal(updated.language, 'es');
  assert.deepEqual(updated.theme, DEFAULT_SETTINGS.theme);
  assert.equal(getState().data.settings.language, 'es');
});

test('showing the recycle bin relocates it away from occupied grid cells', async () => {
  await setState({
    data: {
      bookmarks: [{
        id: 'occupied',
        name: 'Occupied',
        url: 'https://example.com',
        gx: 0,
        gy: 0,
        w: 1,
        h: 1,
        groupId: null,
        folderId: null
      }],
      folders: [],
      recycleBin: structuredClone(DEFAULT_RECYCLE_BIN),
      settings: { ...structuredClone(DEFAULT_SETTINGS), showRecycleBin: false }
    }
  });

  await updateSettings({ showRecycleBin: true });

  assert.equal(getState().data.settings.showRecycleBin, true);
  assert.notDeepEqual(
    [getState().data.recycleBin.gx, getState().data.recycleBin.gy],
    [0, 0]
  );
});

test('saving an unrelated settings draft preserves folder appearance received while Settings is open', async () => {
  await updateSettings(structuredClone(DEFAULT_SETTINGS));
  initDraft(getState().data.settings, 'local');
  setDraftInterfaceTheme('light');
  const folderDefault = normalizeFolderPreset({ backgroundColor: '#123456', showName: false });
  const folderPresets = [{ id: 'remote', name: 'Remote', style: folderDefault }];
  await updateSettings({ folderDefault, folderPresets });

  await updateSettings(buildNewSettings());

  assert.equal(getState().data.settings.interfaceTheme, 'light');
  assert.deepEqual(getState().data.settings.folderDefault, folderDefault);
  assert.deepEqual(getState().data.settings.folderPresets, folderPresets);
  resetState();
});

test('settings folder preset edits merge with received additions, style changes and deletions', async () => {
  const initial = [
    { id: 'removed', name: 'Removed', style: normalizeFolderPreset() },
    { id: 'renamed', name: 'Original', style: normalizeFolderPreset() }
  ];
  await updateSettings({ ...structuredClone(DEFAULT_SETTINGS), folderPresets: initial });
  initDraft(getState().data.settings, 'local');
  const draftAddition = { id: 'local', name: 'Local', style: normalizeFolderPreset() };
  replaceDraftFolderPresets([{ ...initial[1], name: 'Renamed' }, draftAddition]);
  const receivedStyle = normalizeFolderPreset({ backgroundColor: '#123456' });
  const remoteAddition = { id: 'remote', name: 'Remote', style: normalizeFolderPreset() };
  await updateSettings({ folderPresets: [initial[0],
    { ...initial[1], style: receivedStyle }, remoteAddition] });

  await updateSettings(buildNewSettings());

  assert.deepEqual(getState().data.settings.folderPresets, [
    { ...initial[1], name: 'Renamed', style: receivedStyle }, remoteAddition, draftAddition
  ]);
  resetState();
});

test('explicit settings reset replaces newly received folder styles even when the initial draft had defaults', async () => {
  await updateSettings(structuredClone(DEFAULT_SETTINGS));
  initDraft(getState().data.settings, 'local');
  const folderDefault = normalizeFolderPreset({ backgroundColor: '#123456', showName: false });
  const folderPresets = [{ id: 'remote', name: 'Remote', style: folderDefault }];
  await updateSettings({ folderDefault, folderPresets });

  replaceDraftSettings(DEFAULT_SETTINGS);

  assert.equal(hasChanges(), true, 'an explicit reset must be saved even if the opening snapshot had defaults');
  await updateSettings(buildNewSettings());
  assert.deepEqual(getState().data.settings.folderDefault, DEFAULT_SETTINGS.folderDefault);
  assert.deepEqual(getState().data.settings.folderPresets, []);

  // A fresh settings session resumes merging instead of keeping reset intent.
  initDraft(getState().data.settings, 'local');
  assert.equal(hasChanges(), false);
  setDraftInterfaceTheme('light');
  await updateSettings({ folderDefault, folderPresets });
  await updateSettings(buildNewSettings());
  assert.deepEqual(getState().data.settings.folderDefault, folderDefault);
  assert.deepEqual(getState().data.settings.folderPresets, folderPresets);
  resetState();
});
