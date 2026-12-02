import { flashSuccess } from '../../shared/ui/flash.js';
import { getState } from '../../state/appStore.js';
import { openFolderPresetEditor } from '../folders/folderEditorModal.js';
import {
  commitDraftFolderDefault,
  getDraftFolderDefault,
  getDraftFolderPresets,
  replaceDraftFolderPresets
} from './settingsDraft.js';
import { updateSettings } from './settingsActions.js';

/** Composes folder appearance editing with the Settings draft and persistence. */
export function initFolderSection({ onRequestSaveStateUpdate }) {
  const configureButton = document.getElementById('settings-folder-configure');
  const events = new AbortController();
  configureButton.addEventListener('click', () => {
    openFolderPresetEditor(getDraftFolderDefault(), {
      onApply: async preset => {
        await updateSettings({ folderDefault: preset });
        if (getState().ui.persistence.status === 'error') {
          throw new Error('Could not persist the default folder style.');
        }
        commitDraftFolderDefault(preset);
        onRequestSaveStateUpdate();
        flashSuccess('flash.settings.folderDefaultSaved');
      },
      getPresets: getDraftFolderPresets,
      replacePresets: replaceDraftFolderPresets,
      onPresetsChange: onRequestSaveStateUpdate
    });
  }, { signal: events.signal });
  return { destroy: () => events.abort() };
}
