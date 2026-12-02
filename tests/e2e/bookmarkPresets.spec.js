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
    const { migratePersistedData } = await import('/src/platform/storage/dataSchema.js');
    const current = getState().data;
    await setState({ data: migratePersistedData({
      ...current,
      bookmarks: [{
        id: 'preset-bookmark', name: 'Keep this name', url: 'https://bookmark.example/path',
        urlLocked: true, groupId: 'preset-workspace', folderId: 'preset-folder',
        gx: 1, gy: 2, w: 2, h: 1, createdAt: 1234, updatedAt: 5678
      }],
      folders: [{ id: 'preset-folder', name: 'Keep this folder', groupId: 'preset-workspace' }],
      settings: {
        ...current.settings,
        language: 'en',
        bookmarkGroups: [{ id: 'preset-workspace', name: 'Keep this workspace' }],
        activeBookmarkGroupId: 'preset-workspace',
        bookmarkPresets: [{ id: 'bookmark-look', name: 'Saved bookmark look', style: {
          iconId: 'mail', iconColor: '#456789', backgroundFavicon: false,
          backgroundColor: '#123456', textColor: '#fedcba', noBackground: false,
          showText: true, showFavicon: true, captionPosition: 'right'
        } }],
        folderPresets: [{ id: 'folder-look', name: 'Folder only', style: { backgroundColor: '#abcdef' } }]
      }
    }) });
  });
  await expectAppSaved(page);
});

async function openBookmarkEditor(page) {
  await page.evaluate(async () => {
    (await import('/src/features/bookmarks/bookmarkModal.js')).openEditBookmark('preset-bookmark');
  });
  const editor = page.locator('#edit-bookmark-modal');
  await expect(editor).toBeVisible();
  await expect(editor.getByRole('tab')).toHaveText(['General', 'Style', 'Library']);
  await editor.getByRole('tab', { name: 'Library', exact: true }).click();
  return editor;
}

test('bookmark editing quickly loads only saved bookmark styles and cancelling discards the draft', async ({ page }) => {
  const before = await data(page);
  const editor = await openBookmarkEditor(page);
  await expect(editor.locator('[data-preset-select]')).toHaveValue('bookmark-look');
  await expect(editor.locator('[data-preset-select]')).not.toContainText('Folder only');
  await expect(editor.locator('[data-preset-name]')).toBeHidden();
  await expect(editor.locator('[data-preset-save]')).toBeHidden();
  await expect(editor.locator('[data-preset-delete]')).toBeHidden();
  await editor.getByRole('tab', { name: 'General', exact: true }).click();
  await editor.locator('[data-field="name"]').fill('Keep this draft name');
  await editor.getByRole('tab', { name: 'Library', exact: true }).click();
  await editor.locator('[data-preset-apply]').click();
  await expect(editor.locator('[data-field="backgroundColor"]')).toHaveValue('#123456');
  await expect(editor.locator('[data-field="name"]')).toHaveValue('Keep this draft name');
  await expect(editor.locator('[data-field="url"]')).toHaveValue(before.bookmarks[0].url);
  await expect(editor.locator('.bookmark-preview [data-icon-id="mail"]')).toBeVisible();
  await expect(editor.locator('#edit-bookmark-modal-save')).toBeEnabled();
  expect(await data(page)).toEqual(before);
  await editor.locator('#edit-bookmark-modal-cancel').click();
  await page.locator('#alert-modal-accept').click();
  await expect(editor).toBeHidden();
  expect(await data(page)).toEqual(before);
});

test('loading a bookmark style supports draft undo and redo and saving preserves identity and placement', async ({ page }) => {
  const before = await data(page);
  const original = before.bookmarks[0];
  const editor = await openBookmarkEditor(page);
  await editor.locator('[data-preset-apply]').click();
  const save = editor.locator('#edit-bookmark-modal-save');
  await expect(editor.locator('[data-editor-history="undo"]')).toBeEnabled();
  await editor.locator('[data-editor-history="undo"]').click();
  await expect(editor.locator('[data-field="backgroundColor"]')).toHaveValue(original.backgroundColor);
  await expect(save).toBeDisabled();
  await editor.locator('[data-editor-history="redo"]').click();
  await expect(editor.locator('[data-field="backgroundColor"]')).toHaveValue('#123456');
  expect(await data(page)).toEqual(before);
  await save.click();
  await expect(editor).toBeHidden();
  await expectAppSaved(page);
  const saved = await data(page);
  const identity = Object.fromEntries(['id', 'name', 'url', 'urlLocked', 'groupId', 'folderId',
    'gx', 'gy', 'w', 'h', 'createdAt'].map(key => [key, original[key]]));
  expect(saved.bookmarks[0]).toMatchObject({ ...identity,
    iconId: 'mail', backgroundColor: '#123456', textColor: '#fedcba', captionPosition: 'right' });
  expect(saved.folders).toEqual(before.folders);
  expect(saved.settings).toEqual(before.settings);
  await page.reload();
  await expectAppReady(page);
  await openBookmarkEditor(page);
  await expect(editor.locator('[data-field="backgroundColor"]')).toHaveValue('#123456');
  await expect(editor.locator('[data-editor-history="undo"]')).toBeDisabled();
});

test('an empty bookmark library disables loading and creation keeps its original two tabs', async ({ page }) => {
  await page.evaluate(async () => {
    const { getState, setState } = await import('/src/state/appStore.js');
    await setState({ data: { settings: { ...getState().data.settings, bookmarkPresets: [] } } });
  });
  await expectAppSaved(page);
  const editor = await openBookmarkEditor(page);
  await expect(editor.locator('[data-preset-select]')).toBeDisabled();
  await expect(editor.locator('[data-preset-apply]')).toBeDisabled();
  await expect(editor.locator('#edit-bookmark-modal-save')).toBeDisabled();
  await editor.locator('#edit-bookmark-modal-cancel').click();
  await page.evaluate(async () => {
    (await import('/src/features/bookmarks/bookmarkModal.js')).openAddBookmark();
  });
  await editor.locator('#bookmark-modal-density-toggle').click();
  await expect(editor.getByRole('tab')).toHaveText(['General', 'Style']);
  await expect(editor.locator('[data-bookmark-preset-library]')).toHaveCount(0);
});
