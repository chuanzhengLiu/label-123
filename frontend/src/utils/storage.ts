const TASKS_KEY = 'task-manager-tasks';
const SESSIONS_KEY = 'task-manager-sessions';
const SETTINGS_KEY = 'task-manager-settings';
const LEGACY_KEY = 'task-manager-data';

export { TASKS_KEY, SESSIONS_KEY, SETTINGS_KEY };

function migrateFromLegacy() {
  try {
    const legacyData = localStorage.getItem(LEGACY_KEY);
    if (!legacyData) return;
    const parsed = JSON.parse(legacyData);
    if (parsed.tasks?.length) localStorage.setItem(TASKS_KEY, JSON.stringify(parsed.tasks));
    if (parsed.pomodoroSessions?.length) localStorage.setItem(SESSIONS_KEY, JSON.stringify(parsed.pomodoroSessions));
    if (parsed.settings) localStorage.setItem(SETTINGS_KEY, JSON.stringify(parsed.settings));
    localStorage.removeItem(LEGACY_KEY);
  } catch {
    /* ignore legacy migration errors */
  }
}

migrateFromLegacy();
