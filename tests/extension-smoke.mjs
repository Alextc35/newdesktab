import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';

const executablePath = process.env.NEWDESKTAB_BROWSER_PATH;
const loadThroughDevTools = process.env.NEWDESKTAB_EXTENSION_CDP === '1';
const extensionPath = process.env.NEWDESKTAB_EXTENSION_PATH
  ? resolve(process.env.NEWDESKTAB_EXTENSION_PATH)
  : fileURLToPath(new URL('..', import.meta.url));
const manifest = JSON.parse(readFileSync(resolve(extensionPath, 'manifest.json'), 'utf8'));
let page;
const errors = [];
const consoleErrors = [];
const context = await chromium.launchPersistentContext('', {
  ...(executablePath ? { executablePath } : { channel: 'chromium' }),
  ...(loadThroughDevTools ? { ignoreDefaultArgs: ['--disable-extensions'] } : {}),
  headless: true,
  args: [
    ...(loadThroughDevTools ? ['--enable-unsafe-extension-debugging'] : [
      `--disable-extensions-except=${extensionPath}`,
      `--load-extension=${extensionPath}`
    ]),
    '--headless=new',
    '--no-first-run'
  ]
});

try {
  // Use a fresh profile and keep the smoke check independent of image providers.
  await context.route(/^https?:/, route => route.abort());
  page = await context.newPage();
  if (loadThroughDevTools) {
    const session = await context.browser().newBrowserCDPSession();
    await session.send('Extensions.loadUnpacked', { path: extensionPath });
    await session.detach();
  }
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  await page.goto('chrome://newtab/');
  await page.waitForLoadState('domcontentloaded');

  assert.match(page.url(), /^chrome-extension:\/\/.+\/newtab\.html$/);
  assert.equal(new URL(page.url()).pathname, `/${manifest.chrome_url_overrides.newtab}`);
  await page.locator('#workspace-toolbar').waitFor({ state: 'visible' });
  await page.locator('#bookmark-container[tabindex="-1"]').waitFor({ state: 'visible' });
  assert.deepEqual(await page.evaluate(async () => ({
    live: (await import('./state/appStore.js')).getState().data.schemaVersion,
    saved: (await chrome.storage.local.get('schemaVersion')).schemaVersion
  })), { live: 2, saved: 2 });
  try {
    assert.equal(await page.locator('#bookmark-container .bookmark').count(), 0);
  } catch (error) {
    throw new Error([
      error.message,
      `Page errors: ${errors.join(' | ') || 'none'}`,
      `Console errors: ${consoleErrors.join(' | ') || 'none'}`
    ].join('\n'), { cause: error });
  }
  await page.locator('#release-notes-modal').waitFor({ state: 'visible' });
  assert.equal(await page.locator('#release-notes-version').textContent(), `v${manifest.version}`);
  await page.locator('#release-notes-continue').click();
  await page.locator('#onboarding-modal').waitFor({ state: 'visible' });
  await page.locator('#onboarding-skip').click();
  await page.locator('#daily-tip').waitFor({ state: 'visible' });
  await page.evaluate(async () => {
    const { addBookmark } = await import('./features/bookmarks/bookmarkActions.js');
    const { requirePersistence } = await import('./state/appStore.js');
    const bookmark = addBookmark({ name: 'Release smoke', url: 'https://smoke.internal', gx: 5, gy: 0 });
    if (!bookmark) throw new Error('The smoke bookmark was rejected.');
    await requirePersistence();
    const { bookmarks } = await chrome.storage.local.get('bookmarks');
    if (!bookmarks?.some(item => item.id === bookmark.id)) {
      throw new Error('The smoke bookmark was not saved before reloading.');
    }
  });
  await page.reload();
  await page.getByRole('link', { name: /Release smoke/ }).waitFor({ state: 'visible' });

  await page.evaluate(async () => {
    const bookmark = (await import('./state/appStore.js')).getState().data.bookmarks.find(item => item.name === 'Release smoke');
    (await import('./features/bookmarks/bookmarkModal.js')).openEditBookmark(bookmark.id);
  });
  const editor = page.locator('#edit-bookmark-modal');
  await editor.locator('[data-tab-button="style"]').click();
  assert.equal(await editor.locator('[data-editor-history="undo"]').isDisabled(), true);
  await editor.locator('[data-appearance-look="midnight"]').click();
  await page.keyboard.press('Control+z');
  await page.waitForFunction(() => document.getElementById('edit-bookmark-modal-save').disabled);
  await page.locator('.flash-info.show').last().waitFor({ state: 'visible' });
  await editor.locator('[data-editor-history="redo"]').click();
  await page.waitForFunction(() => !document.getElementById('edit-bookmark-modal-save').disabled);
  await editor.locator('[data-editor-history="undo"]').click();
  await page.waitForFunction(() => document.getElementById('edit-bookmark-modal-save').disabled);
  await editor.locator('#edit-bookmark-modal-cancel').click();
  await editor.waitFor({ state: 'hidden' });

  await page.keyboard.press('KeyS');
  await page.locator('[data-tab="settings-modal-tab-help"]').click();
  await page.locator('#settings-open-manual').click();
  await page.locator('#manual-modal').waitFor({ state: 'visible' });
  await page.locator('#manual-close').click();
  await page.locator('#settings-modal-tab-help').waitFor({ state: 'visible' });
  await page.locator('[data-tab="settings-modal-tab-info"]').click();
  await page.locator('#settings-open-release-notes').waitFor({ state: 'visible' });
  assert.equal(await page.locator('#settings-open-manual').isVisible(), false);
  await page.locator('#settings-modal-cancel').click();

  await page.keyboard.press('KeyE');
  await page.waitForFunction(async () => (await import('./state/appStore.js')).getState().ui.isEditing);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(async () => !(await import('./state/appStore.js')).getState().ui.isEditing);

  await page.keyboard.press('KeyB');
  await page.locator('#edit-bookmark-modal').waitFor({ state: 'visible' });
  await page.keyboard.press('Escape');
  await page.locator('#edit-bookmark-modal').waitFor({ state: 'hidden' });
  await page.keyboard.press('KeyF');
  await page.locator('#edit-folder-modal').waitFor({ state: 'visible' });
  await page.keyboard.press('Escape');
  await page.locator('#edit-folder-modal').waitFor({ state: 'hidden' });

  // Reopen a persisted folder after startup: its appearance presets and URL
  // lock need the fully initialized editor, including under extension CSP.
  const folderId = await page.evaluate(async () => {
    const { createBookmarkFolder } = await import('./features/folders/folderActions.js');
    const { getMaxVisibleCols, getMaxVisibleRows } = await import('./features/grid/gridLayout.js');
    const { requirePersistence } = await import('./state/appStore.js');
    const folder = createBookmarkFolder('Folder smoke', {
      columns: getMaxVisibleCols(), rows: getMaxVisibleRows()
    }, {
      backgroundImageUrl: 'https://smoke.internal/folder.png',
      backgroundImageUrlLocked: true
    });
    await requirePersistence();
    return folder.id;
  });
  await page.reload();
  await page.locator(`[data-folder-id="${folderId}"] .folder-open`).click();
  await page.locator('#folder-modal-edit-toggle').click();
  await page.locator('#folder-modal-customize').click();
  const folderEditor = page.locator('#edit-folder-modal');
  await folderEditor.waitFor({ state: 'visible' });
  await folderEditor.locator('[data-tab="folder-editor-panel-style"]').click();
  const folderImage = folderEditor.locator('#folder-editor-image');
  assert.equal(await folderImage.inputValue(), 'https://smoke.internal/folder.png');
  assert.equal(await folderImage.evaluate(input => input.readOnly), true);
  await folderEditor.locator('[data-appearance-look="midnight"]').click();
  await folderEditor.locator('[data-editor-history="undo"]').click();
  assert.equal(await folderImage.inputValue(), 'https://smoke.internal/folder.png');
  assert.equal(await folderImage.evaluate(input => input.readOnly), true);
  await folderEditor.locator('#folder-editor-image-toggle').click();
  assert.equal(await folderImage.evaluate(input => input.readOnly), false);
  await folderImage.fill('https://smoke.internal/updated-folder.png');
  await folderEditor.locator('#edit-folder-modal-save').click();
  await folderEditor.waitFor({ state: 'hidden' });
  await page.keyboard.press('Escape');
  await page.reload();
  await page.locator(`[data-folder-id="${folderId}"] .folder-open`).waitFor({ state: 'visible' });
  assert.deepEqual(await page.evaluate(async id => {
    const { getState } = await import('./state/appStore.js');
    const folder = getState().data.folders.find(item => item.id === id);
    return { image: folder.backgroundImageUrl, locked: folder.backgroundImageUrlLocked };
  }, folderId), { image: 'https://smoke.internal/updated-folder.png', locked: false });

  await page.keyboard.press('KeyW');
  await page.locator('#widget-catalog-modal').waitFor({ state: 'visible' });
  await page.keyboard.press('Escape');
  await page.locator('#widget-catalog-modal').waitFor({ state: 'hidden' });
  await page.keyboard.press('KeyS');
  await page.locator('#settings-modal').waitFor({ state: 'visible' });
  await page.keyboard.press('Escape');

  // A popup is its own extension page. It must hydrate the same persisted
  // state and be able to save without the New Tab page being in focus.
  assert.equal(manifest.action.default_popup, 'src/popup.html');
  assert.ok(manifest.permissions.includes('activeTab'));
  const popup = await context.newPage();
  popup.on('pageerror', error => errors.push(`Popup: ${error.message}`));
  await popup.goto(new URL(`/${manifest.action.default_popup}`, page.url()).href);
  await popup.locator('#quick-save-workspace option').first().waitFor({ state: 'attached' });
  await popup.waitForFunction(() => document.getElementById('quick-save-tab-title').textContent !== '…');
  assert.deepEqual(await popup.locator('#quick-save-form input, #quick-save-form select, #quick-save-submit')
    .evaluateAll(controls => controls.map(control => control.disabled)), [true, true, true, true]);
  const popupResult = await popup.evaluate(async () => {
    const { saveQuickBookmark } = await import('./features/quick-save/quickSaveActions.js');
    const { getState, setState, requirePersistence } = await import('./state/appStore.js');
    const settings = getState().data.settings;
    await setState({ data: { settings: { ...settings, bookmarkDefault: {
      ...settings.bookmarkDefault,
      iconId: 'notes',
      noBackground: false, backgroundColor: '#123456', textColor: '#abcdef',
      backgroundFavicon: false, showFavicon: true
    } } } });
    await requirePersistence();
    const sourceTab = await chrome.tabs.create({ url: 'about:blank', active: false });
    const result = await saveQuickBookmark({ name: 'Popup smoke', url: 'https://popup.test' });
    const tabStillOpen = await chrome.tabs.get(sourceTab.id).then(() => true, () => false);
    const { bookmarks } = await chrome.storage.local.get('bookmarks');
    return { ...result, tabStillOpen, storedBookmark: bookmarks.find(item => item.id === result.bookmark?.id) };
  });
  assert.equal(popupResult.reason, null);
  assert.equal(popupResult.tabStillOpen, true);
  for (const bookmark of [popupResult.bookmark, popupResult.storedBookmark]) {
    assert.equal(bookmark.iconId, 'notes');
    assert.equal(bookmark.noBackground, false);
    assert.equal(bookmark.backgroundColor, '#123456');
    assert.equal(bookmark.textColor, '#abcdef');
    assert.equal(bookmark.backgroundFavicon, false);
    assert.equal(bookmark.showFavicon, true);
  }
  await page.getByRole('link', { name: /Popup smoke/ }).waitFor({ state: 'visible' });
  await page.getByRole('link', { name: /Popup smoke/ }).locator('[data-icon-id="notes"]').waitFor({ state: 'visible' });
  await popup.close();

  const missingImage = await page.evaluate(async () => {
    const { getState } = await import('./state/appStore.js');
    const { createBackupEnvelope } = await import('./platform/storage/dataSchema.js');
    const data = getState().data;
    const bookmark = data.bookmarks.find(item => item.name === 'Release smoke');
    bookmark.backgroundImageLocal = 'newdesktab-local-image:2c5b9a2e-3f0e-4c7e-889c-72117afc09e9';
    bookmark.backgroundImageSource = 'local';
    bookmark.backgroundImageUrl = 'https://smoke.internal/fallback.png';
    const imported = await (await import('./features/settings/backupActions.js')).importBackup(
      new File([JSON.stringify(createBackupEnvelope(data))], 'missing-image.json'));
    const saved = (await chrome.storage.local.get('bookmarks')).bookmarks.find(item => item.name === 'Release smoke');
    return { imported, local: saved.backgroundImageLocal, source: saved.backgroundImageSource, url: saved.backgroundImageUrl };
  });
  assert.deepEqual(missingImage, { imported: true, local: null, source: 'url', url: 'https://smoke.internal/fallback.png' });

  // Exercise ZIP generation and restoration under the real Manifest V3 CSP.
  const backupDownload = page.waitForEvent('download');
  await page.evaluate(async () => {
    const { saveLocalVideo } = await import('./platform/images/localVideos.js');
    const { getState, setState, requirePersistence } = await import('./state/appStore.js');
    const local = await saveLocalVideo(new File(['extension video fixture'], 'smoke.webm', { type: 'video/webm' }));
    const data = getState().data;
    await setState({ data: { settings: { ...data.settings, theme: {
      ...data.settings.theme, backgroundDefault: true,
      backgroundMedia: [{ id: 'smoke-video', type: 'video', local, source: 'local' }]
    } } } });
    await requirePersistence();
    await (await import('./features/settings/backupActions.js')).exportBackup();
  });
  const downloaded = await backupDownload;
  assert.match(downloaded.suggestedFilename(), /\.zip$/);
  const zipBytes = readFileSync(await downloaded.path());
  assert.equal(zipBytes.readUInt32LE(0), 0x04034b50);
  const restored = await page.evaluate(async bytes => {
    const { clearAllLocalData } = await import('./state/appStore.js');
    await clearAllLocalData();
    return (await import('./features/settings/backupActions.js')).importBackup(
      new File([new Uint8Array(bytes)], 'smoke.zip', { type: 'application/zip' }));
  }, [...zipBytes]);
  assert.equal(restored, true);
  await page.reload();
  await page.getByRole('link', { name: /Popup smoke/ }).waitFor({ state: 'visible' });
  assert.deepEqual(await page.evaluate(async () => {
    const { getState } = await import('./state/appStore.js');
    const { resolveLocalVideo, getLocalVideoName } = await import('./platform/images/localVideos.js');
    const local = getState().data.settings.theme.backgroundMedia[0].local;
    return { name: getLocalVideoName(local), text: await (await fetch(resolveLocalVideo(local))).text() };
  }), { name: 'smoke.webm', text: 'extension video fixture' });

  // Check the new layout preferences under the packaged extension's real origin.
  await page.evaluate(async () => {
    const { getState, setState, requirePersistence } = await import('./state/appStore.js');
    const { updateBookmarkById } = await import('./features/bookmarks/bookmarkActions.js');
    const bookmark = getState().data.bookmarks.find(item => item.name === 'Release smoke');
    updateBookmarkById(bookmark.id, {
      captionPosition: 'right', backgroundFavicon: false, showText: true, showFavicon: true
    });
    await setState({ data: { settings: { ...getState().data.settings, windowResizeMode: 'relative' } } });
    await requirePersistence();
  });
  await page.setViewportSize({ width: 700, height: 500 });
  await page.waitForFunction(() => {
    const viewport = document.getElementById('bookmark-viewport');
    const grid = document.getElementById('bookmark-container');
    return viewport.classList.contains('is-relative-grid')
      && Math.abs(viewport.scrollLeft - (grid.clientWidth - viewport.clientWidth) / 2) <= 1
      && Math.abs(viewport.scrollTop - (grid.clientHeight - viewport.clientHeight) / 2) <= 1;
  });
  await page.locator('#bookmark-viewport').evaluate(viewport => {
    viewport.scrollLeft = 160;
    viewport.scrollTop = 100;
  });
  await page.waitForFunction(() => {
    const position = JSON.parse(localStorage.getItem('newdesktab:grid-scroll:v1:main') || 'null');
    return position?.x === 160 && position?.y === 100;
  });
  await page.reload();
  await page.getByRole('link', { name: /Release smoke/ }).waitFor({ state: 'visible' });
  await page.waitForFunction(() => {
    const viewport = document.getElementById('bookmark-viewport');
    return viewport.scrollLeft === 160 && viewport.scrollTop === 100;
  });
  const caption = page.getByRole('link', { name: /Release smoke/ }).locator('.bookmark-info');
  const captionIcon = await caption.locator('.bookmark-favicon').boundingBox();
  const captionName = await caption.locator('.bookmark-title').boundingBox();
  assert.ok(captionIcon && captionName && captionIcon.x >= captionName.x + captionName.width,
    'The saved right-hand caption must put the icon after its name.');

  assert.deepEqual(errors, []);
  assert.equal(consoleErrors.some(message => message.includes('[NewDeskTab] Could not initialize the page:')),
    false, `Startup errors: ${consoleErrors.join(' | ')}`);
  console.log(`Extension smoke passed: ${manifest.version}, new tab, folder editing, popup save, reload, shortcuts, ZIP video backup, local grid scroll and caption position.`);
} catch (error) {
  const state = await page?.evaluate(async () => {
    const { getState } = await import('./state/appStore.js');
    const { bookmarks } = await chrome.storage.local.get('bookmarks');
    return {
      persistence: getState().ui.persistence,
      liveBookmarks: getState().data.bookmarks.map(item => item.name),
      savedBookmarks: bookmarks?.map(item => item.name),
      openModals: [...document.querySelectorAll('.is-open')].map(element => element.id)
    };
  }).catch(diagnosticError => ({ error: diagnosticError.message }));
  console.error('Extension smoke diagnostics:', JSON.stringify({
    extensionPath, url: page?.url(), errors, consoleErrors, state
  }, null, 2));
  throw error;
} finally {
  await context.close();
}
