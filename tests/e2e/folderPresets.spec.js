import { expect, test } from './helpers/test.js';
import { expectAppReady, expectAppSaved } from './helpers/appReady.js';

const data = page => page.evaluate(async () => structuredClone((await import('/src/state/appStore.js')).getState().data));

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1'
    ? route.continue() : route.abort());
  await page.goto('/tests/browser-harness.html');
  await expectAppReady(page);
  await page.evaluate(async () => {
    const { getState, setState } = await import('/src/state/appStore.js');
    await setState({ data: { settings: { ...getState().data.settings, language: 'en' } } });
    const { createBookmarkFolder } = await import('/src/features/folders/folderActions.js');
    createBookmarkFolder('Existing', { columns: 12, rows: 6 });
  });
  await expectAppSaved(page);
});

async function openDefaultEditor(page) {
  await page.keyboard.press('KeyS');
  await expect(page.locator('#settings-modal')).toBeVisible();
  await page.locator('[data-tab="settings-modal-tab-bookmark"]').click();
  await page.locator('#settings-folder-configure').click();
  const editor = page.locator('#edit-folder-modal');
  await expect(editor).toBeVisible();
  await expect(editor.locator('[data-tab="folder-editor-panel-general"]')).toBeHidden();
  await expect(editor.getByRole('tab')).toHaveText(['Library', 'Style']);
  await expect(editor.locator('[data-tab="folder-editor-panel-presets"]')).toHaveAttribute('aria-selected', 'true');
  await expect(editor.locator('[data-tab="folder-editor-panel-presets"]')).toBeFocused();
  await expect(editor.locator('#folder-editor-panel-presets')).toBeVisible();
  await expect(editor.locator('#folder-editor-panel-style')).toBeHidden();
  return editor;
}

test('default folder style applies to new folders while existing identity and appearance stay intact', async ({ page }) => {
  const before = (await data(page)).folders[0];
  const editor = await openDefaultEditor(page);
  await editor.locator('[data-tab="folder-editor-panel-style"]').click();
  await editor.locator('[data-appearance-look="midnight"]').click();
  await editor.locator('#edit-folder-modal-save').click();
  await expect(editor).toBeHidden();
  await expectAppSaved(page);
  expect((await data(page)).folders[0]).toEqual(before);
  await page.locator('#settings-modal-cancel').click();
  await page.evaluate(async () => {
    (await import('/src/features/folders/folderEditorModal.js')).openCreateFolder();
  });
  await page.locator('#folder-editor-name').fill('New folder');
  await page.locator('#edit-folder-modal-save').click();
  await expectAppSaved(page);
  const saved = await data(page);
  const created = saved.folders.find(folder => folder.name === 'New folder');
  expect(created.outerBackgroundColor).toBe('#171717');
  expect(created.noOuterBackground).toBe(false);
  expect(saved.folders.find(folder => folder.id === before.id)).toEqual(before);
  await page.reload();
  await expectAppReady(page);
  expect((await data(page)).settings.folderDefault.outerBackgroundColor).toBe('#171717');
});

test('folder styles have an isolated library, survive settings save and can be reused or removed', async ({ page }) => {
  const editor = await openDefaultEditor(page);
  await editor.locator('[data-tab="folder-editor-panel-style"]').click();
  await editor.locator('[data-appearance-look="midnight"]').click();
  await editor.locator('[data-tab="folder-editor-panel-presets"]').click();
  await editor.locator('[data-preset-name]').fill('Midnight folders');
  await editor.locator('[data-preset-save]').click();
  await expect(editor.locator('[data-preset-select]')).toContainText('Midnight folders');
  await editor.locator('#edit-folder-modal-save').click();
  await page.locator('#settings-modal-save').click();
  await expectAppSaved(page);
  await page.reload();
  await expectAppReady(page);
  const saved = await data(page);
  expect(saved.settings.folderPresets).toHaveLength(1);
  expect(saved.settings.bookmarkPresets).toHaveLength(0);
  expect(saved.settings.folderPresets[0].style).not.toHaveProperty('name');
  expect(saved.settings.folderPresets[0].style).not.toHaveProperty('id');
  const reopened = await openDefaultEditor(page);
  await reopened.locator('[data-tab="folder-editor-panel-style"]').click();
  await reopened.locator('[data-appearance-look="paper"]').click();
  await reopened.locator('[data-tab="folder-editor-panel-presets"]').click();
  await reopened.locator('[data-preset-apply]').click();
  await expect(reopened.locator('#folder-editor-outer-color')).toHaveValue('#171717');
  await reopened.locator('[data-preset-delete]').click();
  await reopened.locator('#edit-folder-modal-cancel').click();
  await page.locator('#settings-modal-save').click();
  await expectAppSaved(page);
  expect((await data(page)).settings.folderPresets).toHaveLength(0);
});

test('cancelling folder defaults discards appearance changes and tab navigation skips hidden controls', async ({ page }) => {
  const before = (await data(page)).settings.folderDefault;
  const editor = await openDefaultEditor(page);
  await page.keyboard.press('ArrowRight');
  await expect(editor.locator('[data-tab="folder-editor-panel-style"]')).toBeFocused();
  await expect(editor.locator('#folder-editor-panel-style')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(editor.locator('[data-tab="folder-editor-panel-presets"]')).toBeFocused();
  await page.keyboard.press('End');
  await expect(editor.locator('[data-tab="folder-editor-panel-style"]')).toBeFocused();
  await editor.locator('[data-appearance-look="midnight"]').click();
  await editor.locator('#edit-folder-modal-cancel').click();
  await page.locator('#alert-modal-accept').click();
  await expect(editor).toBeHidden();
  expect((await data(page)).settings.folderDefault).toEqual(before);
});

test('ordinary folder editing places Library after General and Style while compact creation hides it', async ({ page }) => {
  const editor = await openDefaultEditor(page);
  await editor.locator('#edit-folder-modal-cancel').click();
  await page.locator('#settings-modal-cancel').click();
  await page.evaluate(async () => {
    const { getState } = await import('/src/state/appStore.js');
    (await import('/src/features/folders/folderEditorModal.js')).openFolderEditor(getState().data.folders[0].id);
  });
  await expect(editor).toBeVisible();
  await expect(editor.getByRole('tab')).toHaveText(['General', 'Style', 'Library']);
  await expect(editor.locator('[data-tab="folder-editor-panel-general"]')).toHaveAttribute('aria-selected', 'true');
  await expect(editor.locator('[data-tab="folder-editor-panel-presets"]')).toBeVisible();
  await editor.locator('[data-tab="folder-editor-panel-style"]').click();
  await page.keyboard.press('ArrowLeft');
  await expect(editor.locator('[data-tab="folder-editor-panel-general"]')).toBeFocused();
  await editor.locator('#edit-folder-modal-cancel').click();
  await page.evaluate(async () => {
    (await import('/src/features/folders/folderEditorModal.js')).openCreateFolder();
  });
  await expect(editor).toHaveClass(/is-add-compact/);
  await expect(editor.locator('.edit-bookmark-modal-tabs')).toBeHidden();
  await editor.locator('#folder-modal-density-toggle').click();
  await expect(editor.getByRole('tab')).toHaveText(['General', 'Style']);
  await expect(editor.locator('[data-tab="folder-editor-panel-general"]')).toHaveAttribute('aria-selected', 'true');
  await expect(editor.locator('[data-tab="folder-editor-panel-presets"]')).toBeHidden();
});

test('editing a folder loads library styles into the draft with undo, cancellation and identity preservation', async ({ page }) => {
  await page.evaluate(async () => {
    const { getState, setState } = await import('/src/state/appStore.js');
    const { normalizeFolderPreset } = await import('/src/domain/folders/folderModel.js');
    await setState({ data: { settings: { ...getState().data.settings,
      folderPresets: [{ id: 'saved-folder-style', name: 'Saved folder style',
        style: normalizeFolderPreset({ backgroundColor: '#123456', showPreviews: false, showName: false }) }] }
    } });
  });
  await expectAppSaved(page);
  const before = await data(page);
  const openFolder = () => page.evaluate(async folderId => {
    (await import('/src/features/folders/folderEditorModal.js')).openFolderEditor(folderId);
  }, before.folders[0].id);
  await openFolder();
  const editor = page.locator('#edit-folder-modal');
  await editor.locator('[data-tab="folder-editor-panel-presets"]').click();
  await expect(editor.locator('[data-preset-name]')).toBeHidden();
  await expect(editor.locator('[data-preset-save]')).toBeHidden();
  await expect(editor.locator('[data-preset-delete]')).toBeHidden();
  await expect(editor.locator('[data-preset-apply]')).toBeEnabled();
  await editor.locator('[data-preset-apply]').click();
  await expect(editor.locator('#folder-editor-color')).toHaveValue('#123456');
  await expect(editor.locator('#folder-editor-name')).toHaveValue('Existing');
  await expect(editor.locator('#edit-folder-modal-save')).toBeEnabled();
  expect((await data(page)).folders).toEqual(before.folders);
  await editor.locator('[data-editor-history="undo"]').click();
  await expect(editor.locator('#edit-folder-modal-save')).toBeDisabled();
  await editor.locator('[data-editor-history="redo"]').click();
  await expect(editor.locator('#edit-folder-modal-save')).toBeEnabled();
  await editor.locator('#edit-folder-modal-cancel').click();
  await page.locator('#alert-modal-accept').click();
  expect((await data(page)).folders).toEqual(before.folders);

  await openFolder();
  await editor.locator('[data-tab="folder-editor-panel-presets"]').click();
  await editor.locator('[data-preset-apply]').click();
  await editor.locator('#edit-folder-modal-save').click();
  await expect(editor).toBeHidden();
  await expectAppSaved(page);
  const after = await data(page);
  expect(after.folders[0].backgroundColor).toBe('#123456');
  expect(after.folders[0].showPreviews).toBe(false);
  expect(after.folders[0].showName).toBe(false);
  for (const key of ['id', 'name', 'parentId', 'groupId', 'gx', 'gy', 'w', 'h', 'createdAt']) {
    expect(after.folders[0][key]).toEqual(before.folders[0][key]);
  }
  expect(after.settings.folderPresets).toEqual(before.settings.folderPresets);
  expect(after.settings.folderDefault).toEqual(before.settings.folderDefault);
});

test('default folder previews use a local sample without adding a real bookmark', async ({ page }) => {
  const before = await data(page);
  const editor = await openDefaultEditor(page);
  await editor.locator('[data-tab="folder-editor-panel-style"]').click();
  const sample = editor.locator('#folder-editor-preview .folder-previews .bookmark-favicon-image');
  await expect(sample).toHaveCount(1);
  await expect(sample).toHaveAttribute('src', /assets\/icons\/icon-128\.png$/);
  await editor.locator('#folder-editor-no-background').check();
  await expect(sample).toBeVisible();
  await editor.locator('#folder-editor-show-previews').uncheck();
  await expect(sample).toHaveCount(0);
  await editor.locator('#folder-editor-show-previews').check();
  await expect(sample).toBeVisible();
  expect(await data(page)).toEqual(before);
});

test('editing folders with an empty library disables applying presets', async ({ page }) => {
  await page.evaluate(async () => {
    const { getState } = await import('/src/state/appStore.js');
    (await import('/src/features/folders/folderEditorModal.js')).openFolderEditor(getState().data.folders[0].id);
  });
  const editor = page.locator('#edit-folder-modal');
  await editor.locator('[data-tab="folder-editor-panel-presets"]').click();
  await expect(editor.locator('[data-preset-select]')).toBeDisabled();
  await expect(editor.locator('[data-preset-apply]')).toBeDisabled();
  await expect(editor.locator('#edit-folder-modal-save')).toBeDisabled();
});
