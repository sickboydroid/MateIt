import { DEFAULT_SETTINGS, MAX_DEPTH, MAX_SEARCH_TIME } from "../config.js";

const KEY = "mateitAnalysisSettings";

function preferences(saved = {}) {
  const settings = { ...DEFAULT_SETTINGS };
  if (saved?.limitType === "time") settings.limitType = "time";
  if (Number.isInteger(saved?.depthVal)) {
    settings.depthVal = Math.max(1, Math.min(MAX_DEPTH, saved.depthVal));
  }
  if (Number.isInteger(saved?.timeVal)) {
    settings.timeVal = Math.max(1, Math.min(MAX_SEARCH_TIME, saved.timeVal));
  }
  for (const key of Object.keys(DEFAULT_SETTINGS)) {
    if (typeof settings[key] === "boolean" && typeof saved?.[key] === "boolean") settings[key] = saved[key];
  }
  return settings;
}

export async function loadSettings() {
  try {
    const saved = await chrome.storage.local.get(KEY);
    return preferences(saved[KEY]);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export async function saveSettings(settings) {
  try {
    await chrome.storage.local.set({ [KEY]: preferences(settings) });
  } catch {
    // The current session can still use the settings if storage is unavailable.
  }
}
