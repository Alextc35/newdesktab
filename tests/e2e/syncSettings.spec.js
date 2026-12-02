import { expect, test } from './helpers/test.js';
import { expectAppReady } from './helpers/appReady.js';

async function start(page, browser = 'chrome') {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1'
    ? route.continue() : route.abort());
  await page.goto(`/tests/browser-harness.html?browser=${browser}`);
  await expectAppReady(page);
  await page.evaluate(() => document.getElementById('settings').click());
}

const mode = page => page.evaluate(async () => (await import('/src/state/appStore.js')).getStorageMode());
const syncTab = page => page.locator('[data-tab="settings-modal-tab-sync"]').click();

test('canceling the localized Sync confirmation keeps Local active', async ({ page }) => {
  await start(page);
  for (const [language, text] of [['en', 'Switch from Local to Synced?'], ['es', '¿Cambiar de Local a Sincronizado?'],
    ['es_419', '¿Cambiar de Local a Sincronizado?'], ['pt_BR', 'Mudar de Local para Sincronizado?']]) {
    await page.locator('[data-tab="settings-modal-tab-general"]').click();
    await page.locator('#language-select').selectOption(language);
    await syncTab(page);
    await page.locator('#storage-mode-sync').click();
    await expect(page.locator('#alert-modal-title')).toContainText(text);
    expect(await mode(page)).toBe('local');
    await page.keyboard.press('Escape');
    await expect(page.locator('#storage-mode-local')).toBeChecked();
  }
});

test('accepting Sync applies immediately and preserves unrelated unsaved edits', async ({ page }) => {
  await start(page);
  await page.locator('#settings-show-recycle-bin').uncheck();
  await syncTab(page);
  await page.locator('#storage-mode-sync').click();
  await page.locator('#alert-modal-accept').click();
  await expect.poll(() => mode(page)).toBe('sync');
  await expect(page.locator('#settings-modal')).toBeVisible();
  await expect(page.locator('#settings-modal-save')).toBeEnabled();
  expect(await page.evaluate(async () => (await import('/src/state/appStore.js')).getState().data.settings.showRecycleBin)).toBe(true);
  await page.locator('[data-tab="settings-modal-tab-general"]').click();
  await expect(page.locator('#settings-show-recycle-bin')).not.toBeChecked();
  await page.locator('#settings-modal-cancel').click();
  await page.locator('#alert-modal-accept').click();
  await expect(page.locator('#settings-modal')).toBeHidden();
  expect(await mode(page)).toBe('sync');
  await page.reload();
  await expectAppReady(page);
  expect(await mode(page)).toBe('sync');
});

test('existing synchronized settings become the current settings draft immediately', async ({ page }) => {
  await start(page);
  await page.evaluate(async () => {
    const { getState } = await import('/src/state/appStore.js');
    const { data } = getState();
    chrome.storage.sync.set({ ...data, bookmarks: [], settings: { ...data.settings, language: 'es', showRecycleBin: false } });
  });
  await syncTab(page);
  await page.locator('#storage-mode-sync').click();
  await page.locator('#alert-modal-accept').click();
  await expect.poll(() => mode(page)).toBe('sync');
  await expect(page.locator('#settings-modal-save')).toBeHidden();
  await expect(page.locator('#storage-mode-sync')).toBeChecked();
  await page.locator('[data-tab="settings-modal-tab-general"]').click();
  await expect(page.locator('#language-select')).toHaveValue('es');
  await expect(page.locator('#settings-show-recycle-bin')).not.toBeChecked();
  await page.locator('#settings-modal-cancel').click();
  await expect(page.locator('#settings-modal')).toBeHidden();
  await expect(page.locator('#alert-modal')).toBeHidden();
  const data = await page.evaluate(async () => (await import('/src/state/appStore.js')).getState().data);
  expect(data.settings.language).toBe('es');
  expect(data.bookmarks).toHaveLength(0);
});

test('failed Sync writes keep the Local choice and the settings dialog usable', async ({ page }) => {
  await start(page);
  await page.evaluate(() => {
    chrome.storage.sync.set = (_items, callback) => {
      chrome.runtime.lastError = { message: 'QUOTA_BYTES quota exceeded' };
      callback();
      chrome.runtime.lastError = null;
    };
  });
  await syncTab(page);
  await page.locator('#storage-mode-sync').click();
  await page.locator('#alert-modal-accept').click();
  await expect(page.locator('.flash-error').last()).toHaveText('Could not change storage mode');
  expect(await mode(page)).toBe('local');
  await expect(page.locator('#storage-mode-local')).toBeChecked();
  await expect(page.locator('#settings-modal-cancel')).toBeEnabled();
});

test('canceling the localized Local confirmation keeps Sync active', async ({ page }) => {
  await start(page);
  await syncTab(page);
  await page.locator('#storage-mode-sync').click();
  await page.locator('#alert-modal-accept').click();
  await expect.poll(() => mode(page)).toBe('sync');
  for (const [language, text] of [['en', 'Switch from Synced to Local?'], ['es', '¿Pasar de Sincronizado a Local?'],
    ['es_419', '¿Pasar de Sincronizado a Local?'], ['pt_BR', 'Mudar de Sincronizado para Local?']]) {
    await page.evaluate(async language => (await import('/src/platform/i18n/i18n.js')).changeLanguage({ language }), language);
    await page.locator('#storage-mode-local').click();
    await expect(page.locator('#alert-modal-title')).toContainText(text);
    expect(await mode(page)).toBe('sync');
    await page.keyboard.press('Escape');
    await expect(page.locator('#storage-mode-sync')).toBeChecked();
  }
});

test('accepting Local copies current data immediately and leaves cloud data untouched', async ({ page }) => {
  await start(page);
  await syncTab(page);
  await page.locator('#storage-mode-sync').click();
  await page.locator('#alert-modal-accept').click();
  await expect.poll(() => mode(page)).toBe('sync');
  const cloud = await page.evaluate(() => JSON.parse(sessionStorage.getItem('newdesktab-test-sync')));
  await page.locator('[data-tab="settings-modal-tab-general"]').click();
  await page.locator('#settings-show-recycle-bin').uncheck();
  await syncTab(page);
  await page.locator('#storage-mode-local').click();
  await page.locator('#alert-modal-accept').click();
  await expect.poll(() => mode(page)).toBe('local');
  await expect(page.locator('#settings-modal')).toBeVisible();
  await expect(page.locator('#storage-mode-local')).toBeChecked();
  await expect(page.locator('#settings-modal-save')).toBeEnabled();
  expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem('newdesktab-test-sync')))).toEqual(cloud);
  const local = await page.evaluate(() => JSON.parse(sessionStorage.getItem('newdesktab-test-local')));
  expect(local.bookmarks).toHaveLength(2);
  expect(local.settings.showRecycleBin).toBe(true);
  await page.locator('[data-tab="settings-modal-tab-general"]').click();
  await expect(page.locator('#settings-show-recycle-bin')).not.toBeChecked();
  await page.locator('#settings-modal-cancel').click();
  await page.locator('#alert-modal-accept').click();
  await page.reload();
  await expectAppReady(page);
  expect(await mode(page)).toBe('local');
});

test('failed Local writes keep Sync active and permit another attempt', async ({ page }) => {
  await start(page);
  await syncTab(page);
  await page.locator('#storage-mode-sync').click();
  await page.locator('#alert-modal-accept').click();
  await expect.poll(() => mode(page)).toBe('sync');
  await page.evaluate(() => {
    chrome.storage.local.set = (_items, callback) => {
      chrome.runtime.lastError = { message: 'Storage write failed' };
      callback();
      chrome.runtime.lastError = null;
    };
  });
  await page.locator('#storage-mode-local').click();
  await page.locator('#alert-modal-accept').click();
  await expect(page.locator('.flash-error').last()).toHaveText('Could not change storage mode');
  expect(await mode(page)).toBe('sync');
  await expect(page.locator('#storage-mode-sync')).toBeChecked();
  await expect(page.locator('#storage-mode-local')).toBeEnabled();
  await expect(page.locator('#settings-modal-cancel')).toBeEnabled();
});

test('Edge loads synchronized folders, workspaces and settings and keeps them after reload', async ({ page }) => {
  await start(page, 'edge');
  await page.evaluate(async () => {
    const { getState } = await import('/src/state/appStore.js');
    const { migratePersistedData } = await import('/src/platform/storage/dataSchema.js');
    const { encodeSyncPayload } = await import('/src/platform/sync/syncTransport.js');
    const { data } = getState();
    const remote = migratePersistedData({
      ...data,
      folders: [{ id: 'edge-folder', name: 'Shared folder', gx: 2, gy: 2, w: 2, h: 1 }],
      bookmarks: data.bookmarks.map((bookmark, index) => index === 0
        ? { ...bookmark, folderId: 'edge-folder' } : bookmark),
      settings: {
        ...data.settings,
        interfaceTheme: 'light',
        showRecycleBin: false,
        bookmarkGroups: [{ id: 'edge-workspace', name: 'Shared workspace' }],
        mainWorkspace: { ...data.settings.mainWorkspace, name: 'Shared main' }
      }
    });
    const encoded = encodeSyncPayload(remote, {
      schemaVersion: remote.schemaVersion,
      writerDeviceId: 'another-edge-device'
    });
    chrome.storage.sync.set(encoded.items);
  });
  await syncTab(page);
  await expect(page.locator('#storage-mode-sync')).toBeEnabled();
  await expect(page.locator('#storage-sync-browser-notice')).toContainText('Microsoft Edge');
  await page.locator('#storage-mode-sync').click();
  await page.locator('#alert-modal-accept').click();
  await expect.poll(() => mode(page)).toBe('sync');
  await page.reload();
  await expectAppReady(page);
  expect(await mode(page)).toBe('sync');
  const data = await page.evaluate(async () => (await import('/src/state/appStore.js')).getState().data);
  expect(data.folders).toEqual([expect.objectContaining({
    id: 'edge-folder', name: 'Shared folder', gx: 2, gy: 2, w: 2, h: 1
  })]);
  expect(data.bookmarks.find(bookmark => bookmark.id === 'test-developed-by').folderId).toBe('edge-folder');
  expect(data.settings.bookmarkGroups).toEqual([expect.objectContaining({
    id: 'edge-workspace', name: 'Shared workspace'
  })]);
  expect(data.settings.mainWorkspace.name).toBe('Shared main');
  expect(data.settings.interfaceTheme).toBe('light');
  expect(data.settings.showRecycleBin).toBe(false);
});

test('Edge keeps Local selected when enabling synchronization fails', async ({ page }) => {
  await start(page, 'edge');
  await page.evaluate(() => {
    chrome.storage.sync.set = (_items, callback) => {
      chrome.runtime.lastError = { message: 'Sync is unavailable' };
      callback();
      chrome.runtime.lastError = null;
    };
  });
  await syncTab(page);
  await page.locator('#storage-mode-sync').click();
  await page.locator('#alert-modal-accept').click();
  await expect(page.locator('.flash-error').last()).toHaveText('Could not change storage mode');
  expect(await mode(page)).toBe('local');
  await expect(page.locator('#storage-mode-local')).toBeChecked();
  await expect(page.locator('#settings-modal-cancel')).toBeEnabled();
});

for (const profile of [
  {
    browser: 'chrome',
    brand: 'Google Chrome',
    excluded: /Microsoft Edge/,
    descriptions: {
      en: 'Available in Google Chrome profiles connected to the same account.',
      es: 'Disponible en perfiles de Google Chrome conectados a la misma cuenta.'
    }
  },
  {
    browser: 'edge',
    brand: 'Microsoft Edge',
    excluded: /Google Chrome|Google Account|cuenta de Google/,
    descriptions: {
      en: 'Available in Microsoft Edge profiles connected to the same account.',
      es: 'Disponible en perfiles de Microsoft Edge conectados a la misma cuenta.'
    }
  }
]) {
  test(`${profile.brand} keeps Sync copy specific to its browser through live language changes`, async ({ page }) => {
    await start(page, profile.browser);
    await syncTab(page);
    const description = page.locator('#storage-sync-description');
    await expect(description).toHaveText(profile.descriptions.en);
    await expect(description).not.toContainText(profile.excluded);
    await page.locator('#storage-mode-sync').click();
    await page.locator('#alert-modal-accept').click();
    await expect.poll(() => mode(page)).toBe('sync');
    const help = page.locator('#storage-sync-help');
    const tooltip = page.locator('#storage-sync-notice');
    await expect(help).toBeVisible();
    await help.click();
    await expect(help).toHaveAttribute('aria-expanded', 'true');
    for (const language of ['en', 'es', 'en']) {
      await page.evaluate(async language => {
        const { changeLanguage } = await import('/src/platform/i18n/i18n.js');
        await changeLanguage({ language });
      }, language);
      await expect(description).toHaveText(profile.descriptions[language]);
      await expect(description).not.toContainText(profile.excluded);
      await expect(tooltip).toBeVisible();
      await expect(tooltip).toContainText(profile.brand);
      await expect(tooltip).not.toContainText(profile.excluded);
      expect(await mode(page)).toBe('sync');
    }
  });
}

for (const browser of ['brave', 'unsupported']) {
  test(`${browser} keeps Sync disabled without opening a confirmation or changing storage`, async ({ page }) => {
    await start(page, browser);
    await syncTab(page);
    const sync = page.locator('#storage-mode-sync');
    const option = page.locator('label[for="storage-mode-sync"]');
    const cloudBefore = await page.evaluate(() => sessionStorage.getItem('newdesktab-test-sync'));
    await expect(page.locator('#storage-sync-description')).toHaveText('Synchronization is unavailable in this browser.');
    await expect(sync).toBeDisabled();
    await expect(option).toHaveAttribute('aria-disabled', 'true');
    await option.click({ force: true });
    await expect(page.locator('#alert-modal')).toBeHidden();
    await expect(page.locator('#storage-mode-local')).toBeChecked();
    expect(await mode(page)).toBe('local');

    // The change handler also rejects a stale or synthetic change event.
    await sync.evaluate(input => {
      input.checked = true;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await expect(sync).toBeDisabled();
    await expect(sync).not.toBeChecked();
    await expect(page.locator('#storage-mode-local')).toBeChecked();
    await expect(page.locator('#alert-modal')).toBeHidden();
    expect(await mode(page)).toBe('local');
    expect(await page.evaluate(() => sessionStorage.getItem('newdesktab-test-sync'))).toBe(cloudBefore);
  });
}
