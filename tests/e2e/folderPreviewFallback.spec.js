import { expect, test } from './helpers/test.js';
import { expectAppReady, expectAppSaved } from './helpers/appReady.js';

test('transparent folder thumbnails retain the same fallback background as the original bookmark', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1'
    ? route.continue() : route.abort());
  await page.goto('/tests/browser-harness.html');
  await expectAppReady(page);
  await page.evaluate(async () => {
    const { DEFAULT_BOOKMARK } = await import('/src/domain/bookmarks/bookmarkDefaults.js');
    const { DEFAULT_FOLDER_STYLE } = await import('/src/domain/folders/folderDefaults.js');
    const { getState, setState } = await import('/src/state/appStore.js');
    const sample = { ...DEFAULT_BOOKMARK, name: 'a', url: '', noBackground: true };
    await setState({ data: {
      bookmarks: [
        { ...sample, id: 'preview-reference', gx: 3, gy: 0, folderId: null },
        { ...sample, id: 'preview-child', gx: 0, gy: 0, folderId: 'transparent-folder' }
      ],
      folders: [{ ...DEFAULT_FOLDER_STYLE, id: 'transparent-folder', name: 'Transparent',
        noBackground: true, noOuterBackground: true, groupId: null, parentId: null,
        gx: 0, gy: 0, w: 2, h: 2 }],
      settings: { ...getState().data.settings, showRecycleBin: false }
    } });
  });
  await expectAppSaved(page);
  for (const interfaceTheme of ['dark', 'light']) {
    await page.evaluate(async theme => {
      const { getState, setState } = await import('/src/state/appStore.js');
      await setState({ data: { settings: { ...getState().data.settings, interfaceTheme: theme } } });
    }, interfaceTheme);
    const reference = page.locator('#bookmark-container > .bookmark:not(.bookmark-folder) .bookmark-favicon-fallback');
    const folder = page.locator('#bookmark-container [data-folder-id="transparent-folder"]');
    const thumbnail = folder.locator('.folder-previews .bookmark-favicon-fallback');
    await expect(reference).toBeVisible();
    await expect(thumbnail).toBeVisible();
    await expect(thumbnail.locator('.bookmark-favicon-initials')).toHaveText('A');
    const background = await reference.evaluate(element => getComputedStyle(element).backgroundColor);
    expect(background).not.toBe('rgba(0, 0, 0, 0)');
    await expect(thumbnail).toHaveCSS('background-color', background);
    await expect(folder.locator('.folder-svg-body')).toHaveCSS('fill', 'none');
  }
});
