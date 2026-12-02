<p align="center">
  <img src="assets/icons/brand-mark.svg" width="88" height="88" alt="New DeskTab logo">
</p>

<h1 align="center">New DeskTab</h1>

<p align="center">
  <strong>Your new tab. Your own space.</strong><br>
  Turn your favorite websites into a desktop you can arrange, personalize and make your own.
</p>

<p align="center">
  Chrome &amp; Edge &nbsp;·&nbsp; 52 languages &nbsp;·&nbsp; No account required
</p>

<p align="center">
  <a href="#get-started">Get started</a> &nbsp;·&nbsp;
  <a href="#make-it-yours">Take a look</a> &nbsp;·&nbsp;
  <a href="docs/guide/USER_GUIDE.md">User guide</a> &nbsp;·&nbsp;
  <a href="https://github.com/Alextc35/newdesktab/issues">Feedback &amp; support</a>
</p>

<p align="center">
  <a href="https://www.youtube.com/watch?v=c87Vxgl1c90">
    <img
      src="https://img.youtube.com/vi/c87Vxgl1c90/maxresdefault.jpg"
      width="100%"
      alt="Watch New DeskTab promotional video on YouTube"
    >
  </a>
</p>

<p align="center">
  <a href="https://www.youtube.com/watch?v=c87Vxgl1c90">
    <strong>▶ Watch the product film on YouTube</strong>
  </a><br>
  <sub>Your browser. Your space. &nbsp;·&nbsp; 56 seconds</sub>
</p>

## A home for the things you open every day

New DeskTab replaces your browser's new tab with a visual bookmark workspace.
Keep your everyday links close, group the rest into folders, and create separate
spaces for work, study or whatever you are into.

| Arrange your way | Keep things together | Set the mood |
| :--- | :--- | :--- |
| Move and resize bookmark cards on a flexible grid. Give important links more room. | Organize links into folders and switch between independent workspaces. | Choose colors, category icons, cover images and image or video wallpapers. |

## Make it yours

Start with a few links, then shape the space around the way you use the web.
Choose default appearances for new bookmarks and folders, and save favorite
styles in their separate preset libraries.

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="assets/store/screenshot-folder-1280x800.png"><img src="assets/store/screenshot-folder-1280x800.png" alt="Folder style editor with a custom cover image and a live preview" width="640"></a>
      <p><strong>Give every folder its own look</strong><br>Choose a cover, colors and icon, with a preview as you edit.</p>
    </td>
    <td width="50%" valign="top">
      <a href="assets/store/screenshot-settings-1280x800.png"><img src="assets/store/screenshot-settings-1280x800.png" alt="General settings showing language, light and dark appearance, and panel visibility" width="640"></a>
      <p><strong>Make yourself comfortable</strong><br>Use a light or dark interface, choose your language and show the panels you need.</p>
    </td>
  </tr>
</table>

## Small details that help every day

- **Bring your Chrome bookmarks.** After the first welcome guide, choose which
  detected links and folders to import. You can also import from Chrome or an
  exported bookmark HTML file in Settings. Toolbar items appear directly in Main.
- **Browse larger collections.** Use nested folders, search, breadcrumbs and
  compact pages, with editing controls to move entries up or down.
- **Save the page you are on.** Click the extension icon to add it to a workspace
  or folder. Existing favorites are identified in the popup.
- **Edit with room to change your mind.** Select several bookmarks, move or style
  them together, and undo or redo workspace changes.
- **Keep your workspace in sync.** Enable optional browser Sync to share bookmarks,
  folders, workspaces and settings across your Chrome devices or your Edge devices.
- **Keep a copy.** Export your New DeskTab bookmarks or make a complete backup,
  including the local media referenced by your workspace.
- **Learn as you go.** A welcome guide, searchable manual and optional daily tips
  are built in, with 52 bundled interface languages.
- **Add a clock.** A resizable clock widget is included and is still in development.
  More work on widgets is planned for upcoming updates.

<details>
  <summary><strong>A closer look at New DeskTab</strong></summary>

  <p>The Information panel brings together the installed version, author and release history.</p>
  <img src="assets/store/screenshot-information-1280x800.png" alt="New DeskTab Information panel with the product logo, version, author and release notes" width="1280">
</details>

## Get started

The current source version is **1.2.0**; the published Chrome Web Store release is
**1.1.2**. See the [changelog](CHANGELOG.md) and
[release checklist](docs/releases/RELEASE_CHECKLIST.md) for changes and validation.

Requires **Chrome / Chromium 123 or newer**, a compatible Microsoft Edge version,
or a compatible Brave version.
To install only the extension files, generate a clean package first.
Packaging requires **Node.js/npm and Python 3.9 or newer**. If you already have
a generated extension ZIP, start at step 3.

1. Download the repository with **Code → Download ZIP** and extract it, or clone it:

   ```sh
   git clone https://github.com/Alextc35/newdesktab.git
   ```

2. Open a terminal in the repository folder and generate the developer ZIP:

   ```sh
   npm run package:dev
   ```

   If your system uses `python` instead of `python3`, run
   `python scripts/package-extension.py --target dev` instead. Installing development
   dependencies with `npm ci` is not required for packaging.

3. Extract the generated `dist/newdesktab-<version>-dev.zip` into a folder you will
   keep on your computer.
4. Open `chrome://extensions` in Chrome, `edge://extensions` in Edge, or
   `brave://extensions` in Brave.
5. Turn on **Developer mode**, choose **Load unpacked**, and select the
   **extracted folder containing `manifest.json`**.
6. Open a new tab. Follow the welcome guide and optionally import your Chrome
   bookmarks, or press **B** to add your first bookmark.

The developer ZIP preserves the source manifest's public `key` for a stable
unpacked extension ID. For Chrome Web Store submission, use `npm run package:store`:
it creates `dist/newdesktab-<version>.zip` without that field. `npm run package:all`
generates both ZIPs and SHA-256 checksums without changing the source manifest.

**A few useful defaults:** `E` to edit · `B` to add a bookmark · `S` for settings ·
`/` to search · `Ctrl + ↑ / ↓` to switch workspaces.
Bookmarks keep their size when the window becomes smaller; choose **Fit window**
in Settings if you prefer to scale the grid to the available area.
The [user guide](docs/guide/USER_GUIDE.md) covers customization, shortcuts and backups.

## Your data, your choice

New DeskTab starts in **Local mode**, saving your workspace in your browser profile.
It has no New DeskTab account, developer-operated backend or analytics.

Optional **browser Sync** can share bookmark data, folders, workspaces and settings
through your Chrome profile and Google Account, or your Edge profile and Microsoft
account. On every device, sign in to the browser profile, enable browser Sync and
its **Extensions** category, and use the same account and extension ID. Selecting
**Synchronized** in New DeskTab alone cannot activate browser-profile Sync.
Chrome and Edge synchronize separately. Brave uses
Local mode. Uploaded images and videos stay on the device; complete backups can
carry referenced local media to another profile.

Export a complete backup before changing installations. Uninstalling removes
the extension's local data. To update an unpacked installation, replace its
files in the same folder and click **Reload** in the extensions page.

Website icons are requested from Google's favicon service, and remote images or
videos load from their hosts. Read the [privacy policy](PRIVACY.md) for the full
details on storage, network requests and exports.

## Explore the project

| I want to… | Start here |
| :--- | :--- |
| Learn the controls and organize my space | [User guide](docs/guide/USER_GUIDE.md) |
| Find technical documentation | [Documentation index](docs/README.md) |
| Run checks or work on the extension | [Development guide](docs/development/DEVELOPMENT.md) · [Contributing](CONTRIBUTING.md) |
| See what changed | [Changelog](CHANGELOG.md) |
| Report a problem or suggest an idea | [GitHub issues](https://github.com/Alextc35/newdesktab/issues) |

<p align="center">
  Made by <a href="https://github.com/Alextc35">Alextc35</a> &nbsp;·&nbsp;
  Open source under the <a href="LICENSE">MIT License</a>
</p>
