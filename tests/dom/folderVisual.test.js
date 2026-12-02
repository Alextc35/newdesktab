import { beforeEach, describe, expect, test } from 'vitest';

import { applyFolderAppearance } from '../../src/features/folders/folderAppearance.js';
import { createFolderVisual } from '../../src/features/folders/folderVisual.js';

beforeEach(() => {
  document.body.replaceChildren();
});

describe('folder visual', () => {
  test('uses the supplied local logo for editor samples and skips it when previews are disabled', () => {
    const sample = [{ name: 'New DeskTab', url: '' }];
    const faviconUrl = 'chrome-extension://preview/assets/icons/icon-128.png';
    const visible = createFolderVisual({ noBackground: true }, sample, { faviconUrl });
    expect(visible.querySelector('.folder-previews .bookmark-favicon-image').getAttribute('src'))
      .toBe(faviconUrl);
    expect(visible.querySelector('.bookmark-favicon-fallback')).toBeNull();
    const hidden = createFolderVisual({ showPreviews: false }, sample, { faviconUrl });
    expect(hidden.querySelector('img')).toBeNull();
  });

  test('keeps icon inversion on fallback initials inside transparent folders', () => {
    const visual = createFolderVisual({ noBackground: true }, [{
      name: 'a', url: '', noBackground: true, invertColorIcon: true
    }]);
    const fallback = visual.querySelector('.bookmark-favicon-fallback');
    expect(fallback.querySelector('.bookmark-favicon-initials').textContent).toBe('A');
    expect(fallback.style.filter).toBe('invert(1)');
  });

  test('uses one fixed-ratio SVG silhouette on every folder surface', () => {
    const visual = createFolderVisual({});
    const svg = visual.querySelector('.folder-svg');

    expect(svg).not.toBeNull();
    expect(svg.getAttribute('viewBox')).toBe('0 0 136 100');
    expect(svg.getAttribute('preserveAspectRatio')).toBe('xMidYMid meet');
    expect(svg.querySelector('.folder-tab')).not.toBeNull();
    expect(svg.querySelector('.folder-svg-body')).not.toBeNull();
  });

  test.each([
    'https://images.test/animated.gif',
    'https://images.test/animated.webp?size=200',
    'data:image/gif;base64,R0lGODlhAQABAAAAACw='
  ])('uses a CSS image layer for animated cover %s', backgroundImageUrl => {
    const visual = createFolderVisual({ backgroundImageUrl });

    expect(visual.classList.contains('has-folder-image-layer')).toBe(true);
    expect(visual.querySelector('.folder-image-layer').style.backgroundImage)
      .toContain(backgroundImageUrl);
    expect(visual.querySelector('.folder-svg pattern')).toBeNull();
    expect(visual.querySelector('.folder-tab')).not.toBeNull();
  });

  test('keeps a compressed local WebP on the SVG image path', () => {
    const visual = createFolderVisual({ backgroundImageUrl: 'data:image/webp;base64,AA==' });

    expect(visual.querySelector('.folder-image-layer')).toBeNull();
    expect(visual.querySelector('.folder-svg pattern image')).not.toBeNull();
  });

  test.each([
    { name: 'without a cover', backgroundImageUrl: null },
    { name: 'with a cover', backgroundImageUrl: 'https://images.test/cover.png' }
  ])('shows all four bookmarks $name', ({ backgroundImageUrl }) => {
    const visual = createFolderVisual({ backgroundImageUrl }, bookmarks(4));

    expect(visual.querySelectorAll('.bookmark-favicon')).toHaveLength(4);
    expect(visual.querySelector('.folder-preview-more')).toBeNull();
  });

  test.each([
    { name: 'five without a cover', backgroundImageUrl: null, count: 5, remainder: '+2' },
    { name: 'six without a cover', backgroundImageUrl: null, count: 6, remainder: '+3' },
    { name: 'five with a cover', backgroundImageUrl: 'https://images.test/cover.png', count: 5, remainder: '+2' },
    { name: 'six with a cover', backgroundImageUrl: 'https://images.test/cover.png', count: 6, remainder: '+3' }
  ])('uses the fourth slot for the remainder with $name', ({ backgroundImageUrl, count, remainder }) => {
    const visual = createFolderVisual({ backgroundImageUrl }, bookmarks(count));

    expect(visual.querySelectorAll('.bookmark-favicon')).toHaveLength(3);
    expect(visual.querySelector('.folder-preview-more').textContent).toBe(remainder);
  });

  test.each([
    { count: 1, remainder: null },
    { count: 4, remainder: '+3' },
    { count: 6, remainder: '+5' }
  ])('reserves the compact remainder for $count bookmarks', ({ count, remainder }) => {
    const visual = createFolderVisual({}, bookmarks(count));

    expect(visual.querySelector('.folder-preview-compact-more')?.textContent ?? null)
      .toBe(remainder);
  });

  test('uses a compact icon tray over cover images', () => {
    const visual = createFolderVisual({
      noBackground: true,
      backgroundImageUrl: 'https://images.test/animated.gif'
    }, bookmarks(5));

    expect(visual.classList.contains('has-folder-bg-image')).toBe(true);
    expect(visual.classList.contains('is-folder-transparent')).toBe(true);
    expect(visual.querySelectorAll('.bookmark-favicon')).toHaveLength(3);
    expect(visual.querySelector('.folder-preview-more').textContent).toBe('+2');
  });

  test('legacy hidden flags do not remove the folder silhouette or its enabled previews', () => {
    const visual = createFolderVisual({ showFolder: false, showPreviews: true }, bookmarks(2));
    expect(visual.querySelector('.folder-svg')).not.toBeNull();
    expect(visual.classList.contains('is-folder-hidden')).toBe(false);
    expect(visual.classList.contains('is-folder-preview-hidden')).toBe(false);
    expect(visual.querySelectorAll('.bookmark-favicon')).toHaveLength(2);
  });

  test.each([{ showPreviews: false }])(
    'does not request bookmark favicons when previews are hidden: %j', visibility => {
      const visual = createFolderVisual({
        ...visibility,
        backgroundImageUrl: 'https://images.test/cover.png'
      }, bookmarks(5));

      expect(visual.querySelectorAll('img')).toHaveLength(0);
      expect(visual.querySelector('.folder-preview-more')).toBeNull();
      expect(visual.querySelector('.folder-preview-compact-more')).toBeNull();
      expect(visual.classList.contains('is-folder-preview-hidden')).toBe(true);
    }
  );

  test('restores automatic appearance when a customized element is reused', () => {
    const visual = createFolderVisual({
      outerBackgroundColor: '#123456',
      showFolder: false,
      showName: false
    });
    expect(visual.style.getPropertyValue('--folder-outer-color')).toBe('#123456');

    applyFolderAppearance(visual, {});

    expect(visual.style.getPropertyValue('--folder-outer-color')).toBe('');
    for (const className of [
      'has-folder-outer-color', 'is-folder-preview-hidden',
      'is-folder-name-hidden'
    ]) expect(visual.classList.contains(className)).toBe(false);
  });

  test.each([false, true])('keeps custom symbols inside the folder face in compact=%s', compact => {
    const visual = createFolderVisual({ iconId: 'ideas', iconColor: '#ffaa00', showPreviews: true }, bookmarks(5), { compact });
    expect(visual.querySelector('.folder-tab')).not.toBeNull();
    expect(visual.querySelector('.folder-svg-body')).not.toBeNull();
    expect(visual.querySelector('.folder-body .folder-category-icon [data-icon-id="ideas"]')).not.toBeNull();
    expect(visual.querySelector('.folder-previews')).toBeNull();
    expect(visual.querySelector('.folder-preview-compact-more')).toBeNull();
    expect(visual.style.getPropertyValue('--folder-category-custom-color')).toBe('#ffaa00');
  });

  test('automatic contrast and symbol color reset do not change the folder fill', () => {
    const visual = createFolderVisual({ backgroundColor: '#ffffff', iconId: 'mail', iconColor: '#ffaa00' });
    applyFolderAppearance(visual, { backgroundColor: '#ffffff', iconId: 'mail' });
    expect(visual.style.getPropertyValue('--folder-color')).toBe('#ffffff');
    expect(visual.style.getPropertyValue('--folder-category-color')).toBe('#242428');
    expect(visual.style.getPropertyValue('--folder-category-custom-color')).toBe('');
  });
});

function bookmarks(count) {
  return Array.from({ length: count }, (_, index) => ({
    id: `bookmark-${index}`,
    name: `Bookmark ${index}`,
    url: `https://bookmark-${index}.internal`
  }));
}
