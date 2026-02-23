(function () {
  const defaultContextMenuHotkey = "q";
  const defaultRecordingHashHighlightEnabled = true;
  const defaultVimNavigationEnabled = false;
  const hotkeyField = document.getElementById("context-menu-hotkey");
  const recordingHashHighlightEnabledField = document.getElementById("recording-hash-highlight-enabled");
  const vimNavigationEnabledField = document.getElementById("vim-navigation-enabled");
  const form = document.getElementById("settings-form");
  const statusEl = document.getElementById("status");

  function getExtensionApi() {
    if (typeof browser !== "undefined") return browser;
    if (typeof chrome !== "undefined") return chrome;
    return null;
  }

  function normalizeHotkey(value) {
    if (typeof value !== "string") return defaultContextMenuHotkey;
    const normalized = value.trim().toLowerCase();
    if (!/^[a-z0-9]$/.test(normalized)) return defaultContextMenuHotkey;
    return normalized;
  }

  function normalizeRecordingHashHighlightEnabled(value) {
    return value !== false;
  }

  function normalizeVimNavigationEnabled(value) {
    return value === true;
  }

  function showStatus(text, isError) {
    statusEl.textContent = text;
    statusEl.style.color = isError ? "#b91c1c" : "#0f766e";
  }

  function loadSettings() {
    const ext = getExtensionApi();
    if (!ext || !ext.storage || !ext.storage.sync) {
      hotkeyField.value = defaultContextMenuHotkey;
      recordingHashHighlightEnabledField.checked = defaultRecordingHashHighlightEnabled;
      vimNavigationEnabledField.checked = defaultVimNavigationEnabled;
      showStatus("Storage API is unavailable in this browser context.", true);
      return;
    }

    ext.storage.sync.get(
      {
        contextMenuHotkey: defaultContextMenuHotkey,
        recordingHashHighlightEnabled: defaultRecordingHashHighlightEnabled,
        vimNavigationEnabled: defaultVimNavigationEnabled
      },
      (result) => {
        const runtimeError = ext.runtime && ext.runtime.lastError;
        if (runtimeError) {
          hotkeyField.value = defaultContextMenuHotkey;
          recordingHashHighlightEnabledField.checked = defaultRecordingHashHighlightEnabled;
          vimNavigationEnabledField.checked = defaultVimNavigationEnabled;
          showStatus(`Failed to load settings: ${runtimeError.message}`, true);
          return;
        }
        hotkeyField.value = normalizeHotkey(result.contextMenuHotkey);
        recordingHashHighlightEnabledField.checked = normalizeRecordingHashHighlightEnabled(
          result.recordingHashHighlightEnabled
        );
        vimNavigationEnabledField.checked = normalizeVimNavigationEnabled(result.vimNavigationEnabled);
      }
    );
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const ext = getExtensionApi();
    if (!ext || !ext.storage || !ext.storage.sync) {
      showStatus("Storage API is unavailable in this browser context.", true);
      return;
    }

    const value = normalizeHotkey(hotkeyField.value);
    hotkeyField.value = value;
    const recordingHashHighlightEnabled = normalizeRecordingHashHighlightEnabled(
      recordingHashHighlightEnabledField.checked
    );
    recordingHashHighlightEnabledField.checked = recordingHashHighlightEnabled;
    const vimNavigationEnabled = normalizeVimNavigationEnabled(vimNavigationEnabledField.checked);
    vimNavigationEnabledField.checked = vimNavigationEnabled;
    ext.storage.sync.set(
      {
        contextMenuHotkey: value,
        recordingHashHighlightEnabled,
        vimNavigationEnabled
      },
      () => {
        const runtimeError = ext.runtime && ext.runtime.lastError;
        if (runtimeError) {
          showStatus(`Failed to save settings: ${runtimeError.message}`, true);
          return;
        }
        showStatus("Settings saved.");
      }
    );
  });

  hotkeyField.addEventListener("input", () => {
    hotkeyField.value = hotkeyField.value.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 1);
  });

  loadSettings();
})();
