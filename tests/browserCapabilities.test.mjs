import assert from 'node:assert/strict';
import test from 'node:test';

import {
  detectSyncBrowser,
  getSyncBrowserSupport,
  SYNC_BROWSERS
} from '../src/platform/browser/browserCapabilities.js';

test('allows sync in branded Google Chrome', () => {
  const navigatorLike = {
    userAgentData: {
      brands: [
        { brand: 'Chromium', version: '140' },
        { brand: 'Google Chrome', version: '140' }
      ]
    }
  };

  assert.equal(detectSyncBrowser(navigatorLike), SYNC_BROWSERS.CHROME);
  assert.deepEqual(getSyncBrowserSupport(navigatorLike), {
    browser: SYNC_BROWSERS.CHROME,
    canSync: true
  });
});

test('detects Brave before its Chrome-compatible user agent', () => {
  const navigatorLike = {
    brave: { isBrave: () => Promise.resolve(true) },
    userAgent: 'Mozilla/5.0 Chrome/140.0.0.0 Safari/537.36'
  };

  assert.equal(detectSyncBrowser(navigatorLike), SYNC_BROWSERS.BRAVE);
  assert.equal(getSyncBrowserSupport(navigatorLike).canSync, false);
});

test('allows the Google Chrome user-agent fallback', () => {
  const navigatorLike = {
    userAgent: 'Mozilla/5.0 Chrome/140.0.0.0 Safari/537.36'
  };

  assert.equal(detectSyncBrowser(navigatorLike), SYNC_BROWSERS.CHROME);
});

test('allows the desktop Microsoft Edge user-agent fallback', () => {
  const navigatorLike = {
    userAgent: 'Mozilla/5.0 Chrome/140.0.0.0 Safari/537.36 Edg/140.0.0.0'
  };

  assert.equal(detectSyncBrowser(navigatorLike), SYNC_BROWSERS.EDGE);
  assert.deepEqual(getSyncBrowserSupport(navigatorLike), {
    browser: SYNC_BROWSERS.EDGE,
    canSync: true
  });
});

test('detects Microsoft Edge before Chrome-compatible client hints', () => {
  const navigatorLike = {
    userAgentData: {
      brands: [
        { brand: 'Chromium', version: '140' },
        { brand: 'Google Chrome', version: '140' },
        { brand: 'Microsoft Edge', version: '140' }
      ]
    },
    userAgent: 'Mozilla/5.0 Chrome/140.0.0.0 Safari/537.36'
  };

  assert.equal(detectSyncBrowser(navigatorLike), SYNC_BROWSERS.EDGE);
  assert.equal(getSyncBrowserSupport(navigatorLike).canSync, true);
});

test('detects desktop Edge by user agent when client hints only identify Chromium', () => {
  const navigatorLike = {
    userAgentData: { brands: [{ brand: 'Chromium', version: '140' }] },
    userAgent: 'Mozilla/5.0 Chrome/140.0.0.0 Safari/537.36 Edg/140.0.0.0'
  };

  assert.equal(detectSyncBrowser(navigatorLike), SYNC_BROWSERS.EDGE);
});

test('keeps Brave unsupported even with an Edge-compatible identity', () => {
  const navigatorLike = {
    brave: {},
    userAgentData: { brands: [{ brand: 'Microsoft Edge', version: '140' }] }
  };

  assert.equal(detectSyncBrowser(navigatorLike), SYNC_BROWSERS.BRAVE);
  assert.equal(getSyncBrowserSupport(navigatorLike).canSync, false);
});

test('keeps mobile Edge, EdgeHTML and other Chromium browsers unsupported', () => {
  const userAgents = [
    'Mozilla/5.0 Chrome/140.0.0.0 Mobile Safari/537.36 EdgA/140.0.0.0',
    'Mozilla/5.0 EdgiOS/140.0.0.0 Mobile Safari/605.1.15',
    'Mozilla/5.0 Chrome/42.0.2311.135 Safari/537.36 Edge/12.246',
    'Mozilla/5.0 Chrome/140.0.0.0 Safari/537.36 OPR/120.0.0.0',
    'Mozilla/5.0 Chromium/140.0.0.0 Safari/537.36',
    'Mozilla/5.0 Firefox/140.0'
  ];

  for (const userAgent of userAgents) {
    assert.equal(getSyncBrowserSupport({ userAgent }).canSync, false, userAgent);
  }
  assert.equal(getSyncBrowserSupport({
    userAgentData: {
      mobile: true,
      brands: [{ brand: 'Microsoft Edge', version: '140' }]
    }
  }).canSync, false);
});
