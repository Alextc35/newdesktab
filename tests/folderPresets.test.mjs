import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_FOLDER_STYLE } from '../src/domain/folders/folderDefaults.js';
import { normalizeFolderPreset } from '../src/domain/folders/folderModel.js';
import { createBackupEnvelope, migratePersistedData, parseBackupPayload } from '../src/platform/storage/dataSchema.js';
import { withoutDeviceImages } from '../src/platform/storage/deviceImageSelections.js';
import { mergeChanges } from '../src/shared/data/mergeChanges.js';
import { prepareBrowserBookmarkImport } from '../src/domain/bookmarks/browserBookmarkImport.js';

test('new folder defaults preserve new-folder transparency without changing legacy folders', () => {
  const data = migratePersistedData({ bookmarks: [], folders: [{ id: 'legacy', name: 'Legacy' }] });
  assert.deepEqual(data.settings.folderDefault, DEFAULT_FOLDER_STYLE);
  assert.deepEqual(data.settings.folderPresets, []);
  assert.equal(data.folders[0].noOuterBackground, false);
  assert.deepEqual(normalizeFolderPreset(null), DEFAULT_FOLDER_STYLE);
});

test('folder defaults and named presets contain appearance only and survive complete backups', () => {
  const style = {
    id: 'discard', name: 'Discard', parentId: 'discard', groupId: 'discard',
    gx: 4, gy: 2, w: 3, h: 2, createdAt: 12, updatedAt: 42,
    outerBackgroundColor: '#ABCDEF', backgroundColor: '#123456', showName: false,
    showPreviews: false, noOuterBackground: false
  };
  const data = migratePersistedData({ bookmarks: [], settings: {
    folderDefault: style,
    folderPresets: [{ id: 'saved', name: 'Saved', style }]
  } });
  for (const preset of [data.settings.folderDefault, data.settings.folderPresets[0].style]) {
    assert.equal(preset.outerBackgroundColor, '#abcdef');
    assert.equal(preset.backgroundColor, '#123456');
    assert.equal(preset.showName, false);
    assert.equal(preset.showPreviews, false);
    for (const key of ['id', 'name', 'parentId', 'groupId', 'gx', 'gy', 'w', 'h', 'createdAt', 'updatedAt']) {
      assert.equal(Object.hasOwn(preset, key), false);
    }
  }
  assert.deepEqual(migratePersistedData(data), data);
  assert.deepEqual(parseBackupPayload(createBackupEnvelope(data)), data);
});

test('folder preset images stay on their device while URL fallbacks remain shareable', () => {
  const style = {
    backgroundImageLocal: 'newdesktab-local-image:4c5b9a2e-3f0e-4c7e-889c-72117afc09e9',
    backgroundImageSource: 'local', backgroundImageUrl: 'https://images.test/folder.png'
  };
  const data = migratePersistedData({ bookmarks: [], settings: {
    folderDefault: style, folderPresets: [{ id: 'saved', name: 'Saved', style }]
  } });
  const shared = withoutDeviceImages(data);
  for (const preset of [shared.settings.folderDefault, shared.settings.folderPresets[0].style]) {
    assert.equal(Object.hasOwn(preset, 'backgroundImageLocal'), false);
    assert.equal(Object.hasOwn(preset, 'backgroundImageSource'), false);
    assert.equal(preset.backgroundImageUrl, style.backgroundImageUrl);
  }
  assert.equal(data.settings.folderDefault.backgroundImageLocal, style.backgroundImageLocal);
});

test('concurrent folder preset additions and edits retain independent changes', () => {
  const initial = { id: 'one', name: 'One', style: { backgroundColor: '#123456', showName: true } };
  const base = { folderPresets: [initial] };
  const next = { folderPresets: [{ ...initial, name: 'Renamed' }, { id: 'two', name: 'Two' }] };
  const latest = { folderPresets: [{ ...initial, style: { ...initial.style, showName: false } }, { id: 'three', name: 'Three' }] };
  assert.deepEqual(mergeChanges(base, next, latest), {
    folderPresets: [{ ...initial, name: 'Renamed', style: { ...initial.style, showName: false } },
      { id: 'three', name: 'Three' }, { id: 'two', name: 'Two' }]
  });
});

test('new imported folders inherit the configured appearance and keep their own identity', () => {
  const data = migratePersistedData({ bookmarks: [], settings: {
    folderDefault: { backgroundColor: '#123456', noOuterBackground: false, showName: false }
  } });
  const result = prepareBrowserBookmarkImport([{ id: 'root', title: '', children: [{ id: 'toolbar', title: 'Bar',
    children: [{ id: 'folder', title: 'Imported', children: [] }] }] }], data);
  assert.ok(result.data.folders.length > 0);
  for (const folder of result.data.folders) {
    assert.equal(folder.backgroundColor, '#123456');
    assert.equal(folder.noOuterBackground, false);
    assert.equal(folder.showName, false);
    assert.ok(folder.id);
    assert.ok(folder.name);
  }
});
