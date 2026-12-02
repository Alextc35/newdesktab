import { t } from '../../platform/i18n/i18n.js';
import { initCustomSelect, refreshCustomSelect } from '../../shared/ui/customSelect.js';

/** Wires an appearance library without owning its draft or persistence. */
export function createPresetLibrary({ root, getPresets, replacePresets, getStyle, onApply, onChange = () => {}, editable = true }) {
  const nameInput = root.querySelector('[data-preset-name]');
  const select = root.querySelector('[data-preset-select]');
  const saveButton = root.querySelector('[data-preset-save]');
  const applyButton = root.querySelector('[data-preset-apply]');
  const deleteButton = root.querySelector('[data-preset-delete]');
  const managementElements = [
    nameInput.closest('.preset-library-card'),
    deleteButton,
    root.querySelector('.preset-library-heading p')
  ].filter(Boolean).map(element => ({ element, hidden: element.hidden }));
  const wasApplyOnly = root.classList.contains('preset-library-apply-only');
  root.classList.toggle('preset-library-apply-only', !editable);
  for (const { element } of managementElements) element.hidden = !editable;
  const events = new AbortController();
  const options = { signal: events.signal };
  const customSelect = initCustomSelect(select);

  function render(selectedId = select.value) {
    const presets = getPresets();
    select.replaceChildren();
    if (!presets.length) {
      const empty = new Option(t('settingsModal.bookmark.presets.empty'), '');
      empty.dataset.i18n = 'settingsModal.bookmark.presets.empty';
      select.add(empty);
    } else {
      for (const preset of presets) select.add(new Option(preset.name, preset.id));
      select.value = presets.some(preset => preset.id === selectedId) ? selectedId : presets[0].id;
    }
    select.disabled = presets.length === 0;
    applyButton.disabled = select.disabled;
    deleteButton.disabled = select.disabled;
    refreshCustomSelect(select);
  }

  nameInput.value = '';
  nameInput.setCustomValidity('');
  if (editable) {
    nameInput.addEventListener('input', () => nameInput.setCustomValidity(''), options);
    saveButton.addEventListener('click', () => {
      const name = nameInput.value.trim();
      if (!name) {
        nameInput.setCustomValidity(t('validation.preset.name'));
        nameInput.reportValidity();
        return;
      }
      const preset = { id: crypto.randomUUID(), name, style: getStyle() };
      replacePresets([...structuredClone(getPresets()), preset]);
      nameInput.value = '';
      render(preset.id);
      onChange();
    }, options);
    deleteButton.addEventListener('click', () => {
      replacePresets(getPresets().filter(preset => preset.id !== select.value));
      render();
      onChange();
    }, options);
  }
  applyButton.addEventListener('click', () => {
    const preset = getPresets().find(preset => preset.id === select.value);
    if (preset) onApply(structuredClone(preset.style));
  }, options);
  render();
  return {
    destroy() {
      events.abort();
      customSelect.destroy();
      nameInput.setCustomValidity('');
      root.classList.toggle('preset-library-apply-only', wasApplyOnly);
      for (const { element, hidden } of managementElements) element.hidden = hidden;
    }
  };
}
