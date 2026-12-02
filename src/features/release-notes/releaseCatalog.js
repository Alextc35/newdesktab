import { compareVersions } from '../../shared/data/compareVersions.js';

/** Add a localized entry here whenever the extension manifest version changes. */
export const RELEASE_NOTES = [{
  version: '1.2.0',
  date: '2026-12-02',
  translation: 'releaseNotes.v1_2_0',
  paragraphs: ['folders', 'sync'],
  highlights: []
}, {
  version: '1.1.2',
  date: '2026-11-24',
  translation: 'releaseNotes.v1_1_2',
  paragraphs: ['sync', 'recovery'],
  highlights: []
}, {
  version: '1.1.1',
  date: '2026-11-24',
  translation: 'releaseNotes.v1_1_1',
  paragraphs: ['improvements', 'preferences'],
  highlights: []
}, {
  version: '1.1.0',
  date: '2026-11-23',
  translation: 'releaseNotes.v1_1_0',
  paragraphs: ['import', 'folders'],
  highlights: []
}, {
  version: '1.0.1',
  date: '2026-11-23',
  translation: 'releaseNotes.v1_0_1',
  paragraphs: ['backup', 'tips'],
  highlights: []
}, {
  version: '1.0.0',
  date: '2026-10-12',
  translation: 'releaseNotes.v1_0_0',
  paragraphs: ['thanks', 'origin', 'desktop', 'closing'],
  highlights: ['workspace', 'appearance', 'search', 'backup', 'sync', 'help']
}];

/** Never show notes for a version newer than the installed extension. */
export function getReleaseNotes(version) {
  if (compareVersions(version, version) === null) throw new TypeError('Invalid release version.');
  const entries = RELEASE_NOTES.filter(entry => compareVersions(entry.version, version) <= 0)
    .toSorted((a, b) => compareVersions(b.version, a.version));
  if (!entries.some(entry => compareVersions(entry.version, version) === 0)) {
    entries.unshift({ version, date: null, translation: 'releaseNotes.generic',
      paragraphs: ['description'], highlights: [] });
  }
  return entries;
}
