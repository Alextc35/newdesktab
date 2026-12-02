/** Browser families with an explicit NewDeskTab synchronization policy. */
export const SYNC_BROWSERS = Object.freeze({
  CHROME: 'chrome',
  EDGE: 'edge',
  BRAVE: 'brave',
  UNSUPPORTED: 'unsupported'
});

function hasBrand(brands, expectedBrand) {
  return Array.isArray(brands)
    && brands.some(entry => entry?.brand === expectedBrand);
}

/**
 * Identifies browser families covered by the extension synchronization policy.
 * Chromium derivatives are checked before their Chrome-compatible identity.
 *
 * @param {Navigator|Object|undefined} navigatorLike
 * @returns {'chrome'|'edge'|'brave'|'unsupported'}
 */
export function detectSyncBrowser(navigatorLike = globalThis.navigator) {
  const brands = navigatorLike?.userAgentData?.brands;
  const userAgent = navigatorLike?.userAgent ?? '';

  if (navigatorLike?.brave || hasBrand(brands, 'Brave')) {
    return SYNC_BROWSERS.BRAVE;
  }

  // Mobile Edge and EdgeHTML do not share the desktop extension contract.
  if (/\b(?:EdgA|EdgiOS|Edge)\//.test(userAgent)) {
    return SYNC_BROWSERS.UNSUPPORTED;
  }

  if (hasBrand(brands, 'Microsoft Edge') || /\bEdg\/\d/.test(userAgent)) {
    return navigatorLike?.userAgentData?.mobile === true
      ? SYNC_BROWSERS.UNSUPPORTED
      : SYNC_BROWSERS.EDGE;
  }

  if (hasBrand(brands, 'Google Chrome')) {
    return SYNC_BROWSERS.CHROME;
  }

  const isChrome = /\bChrome\/\d/.test(userAgent);
  const isAnotherChromiumBrowser = /\b(?:Brave|Chromium|EdgA?|EdgiOS|OPR|Opera|Vivaldi|YaBrowser)\//.test(
    userAgent
  );

  return isChrome && !isAnotherChromiumBrowser
    ? SYNC_BROWSERS.CHROME
    : SYNC_BROWSERS.UNSUPPORTED;
}

/**
 * Chrome and desktop Edge use their own browser account and storage.sync.
 * API availability does not establish whether profile synchronization is on.
 */
export function getSyncBrowserSupport(navigatorLike = globalThis.navigator) {
  const browser = detectSyncBrowser(navigatorLike);

  return {
    browser,
    canSync: browser === SYNC_BROWSERS.CHROME || browser === SYNC_BROWSERS.EDGE
  };
}
