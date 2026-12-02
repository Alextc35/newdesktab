# Localization

[Documentation index](../README.md) · [Development](DEVELOPMENT.md) · [Release notes](../releases/RELEASE_NOTES.md)

The extension ships 52 locales in `src/domain/settings/languageCatalog.js`.
Language names are native names. The selector also searches localized language
and country names, English names, Spanish names and locale codes. English covers
its regional variants; Spanish, Portuguese and Chinese have separate regional
catalogs. Browser language detection also recognizes Norwegian and Filipino
aliases and Chinese script preferences.

Each locale includes the interface, welcome guide, release notes, manual and
Chrome manifest messages. Latin American Spanish shares the Spanish manual.
All dictionaries are bundled JSON; translating or switching languages never
contacts a translation service. Arabic, Hebrew and Persian use right-to-left
interface text; saved folder grid coordinates keep their physical ordering.

The 48 newly added catalogs were generated with machine translation. Their
completeness, variables and manual destinations are tested; native-speaker
review of wording is still recommended before publishing localized store copy.
Existing English, Spanish and Brazilian Portuguese translations are maintained
separately.

The 1.1.0 refresh updates Chrome/HTML import messages and the related folder,
backup and data-retention instructions in every shipped language. Empty folders,
Main placement and Chrome Sync quota errors must describe the same behavior as
the English source. Remove obsolete capacity messages when their runtime use is
removed; an unused 18-bookmark error is not a current folder limit.

The 1.1.1 Spanish correction uses “Principal”, matching `workspace.main`, in
import prompts, release notes and the shared Spanish manual. Keep the same
workspace name consistent across each locale's related messages.

Version 1.2.0 adds folder-default and style-library messages plus browser-specific
Sync copy. Keep bookmark and folder libraries distinct, and preserve the separate
Chrome, Edge and unavailable-browser descriptions. The Sync card should name only
the detected supported browser; the general manual can explain both services.

`node scripts/generate-locales.mjs` generates the additional catalogs from
English using Google Translate during development. It preserves brands,
variables and manual destinations, and caches translated strings under
`dist/translation-cache`. It requires network access and does not run in the
extension. Before regenerating a manually edited catalog, update its cached
translation or preserve the edit separately.

`--review` refreshes number templates with concrete example numbers so the
translator can interpret counters correctly, and retries phrases left in
English. Curated wording lives in `scripts/locale-overrides.json`. UI references
in the manual use the same localized names as the corresponding controls.
Invalid correction files or damaged caches stop generation; the Store description
limit is checked after applying curated corrections, before writing locale files.
Manual search uses Unicode word segmentation for Chinese, Japanese and Thai,
and preserves the vowel marks used by Indic scripts.

`npm run check` validates every dictionary and the searchable select behavior.
`npx playwright test tests/e2e/languageSearch.spec.js` also loads all 52 locales
with external requests blocked and checks country search, keyboard selection,
empty results, persistence and the popup layout in light and dark themes.
