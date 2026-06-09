import { CURRENT_VERSION } from '../types';
import type { AppData, Task, PomodoroSession, AppSettings } from '../types';

const STORAGE_KEY = 'task-manager-data';

const defaultSettings: AppSettings = {
  pomodoro: {
    workDuration: 25,
    breakDuration: 5,
    autoStartBreak: false,
    autoStartWork: false,
    soundEnabled: true,
  },
  theme: 'light',
  language: 'zh-CN',
};

const createDefaultData = (): AppData => ({
  version: CURRENT_VERSION,
  tasks: [],
  pomodoroSessions: [],
  settings: defaultSettings,
});

type Listener = () => void;
const listeners = new Set<Listener>();

// 快照缓存：保证 useSyncExternalStore 在数据未变时返回同一引用
let cachedSnapshot: AppData | null = null;

const invalidateSnapshot = () => {
  cachedSnapshot = null;
};

const notify = () => {
  invalidateSnapshot();
  listeners.forEach((listener) => listener());
};

export const subscribeStorage = (listener: Listener): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

// 跨标签页同步：监听 storage 事件
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) notify();
  });
}

export const storage = {
  getData: (): AppData => {
    if (cachedSnapshot) return cachedSnapshot;
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      if (!data) {
        cachedSnapshot = createDefaultData();
        return cachedSnapshot;
      }

      const parsed = JSON.parse(data) as AppData;
      cachedSnapshot = migrateData(parsed);
      return cachedSnapshot;
    } catch (error) {
      console.error('Failed to load data:', error);
      cachedSnapshot = createDefaultData();
      return cachedSnapshot;
    }
  },

  saveData: (data: AppData): void => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      cachedSnapshot = data;
      listeners.forEach((listener) => listener());
    } catch (error) {
      console.error('Failed to save data:', error);
    }
  },

  exportData: (): string => {
    const data = storage.getData();
    return JSON.stringify(data, null, 2);
  },

  importData: (jsonString: string): boolean => {
    try {
      const data = JSON.parse(jsonString) as AppData;
      const migrated = migrateData(data);
      storage.saveData(migrated);
      return true;
    } catch (error) {
      console.error('Failed to import data:', error);
      return false;
    }
  },

  clearData: (): void => {
    localStorage.removeItem(STORAGE_KEY);
    notify();
  },
};

function migrateData(data: AppData): AppData {
  if (data.version === CURRENT_VERSION) return data;
  
  return {
    ...data,
    version: CURRENT_VERSION,
  };
}

export const taskStorage = {
  getAll: (): Task[] => {
    return storage.getData().tasks;
  },

  getById: (id: string): Task | undefined => {
    return storage.getData().tasks.find(t => t.id === id);
  },

  create: (task: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>): Task => {
    const data = storage.getData();
    const newTask: Task = {
      ...task,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      pomodoroCount: 0,
    };
    storage.saveData({ ...data, tasks: [...data.tasks, newTask] });
    return newTask;
  },

  update: (id: string, updates: Partial<Task>): Task | null => {
    const data = storage.getData();
    const index = data.tasks.findIndex(t => t.id === id);
    if (index === -1) return null;

    const updatedTask: Task = {
      ...data.tasks[index],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    const newTasks = [...data.tasks];
    newTasks[index] = updatedTask;
    storage.saveData({ ...data, tasks: newTasks });
    return updatedTask;
  },

  delete: (id: string): boolean => {
    const data = storage.getData();
    const newTasks = data.tasks.filter(t => t.id !== id);
    if (newTasks.length === data.tasks.length) return false;
    storage.saveData({ ...data, tasks: newTasks });
    return true;
  },

  toggleComplete: (id: string): Task | null => {
    const task = taskStorage.getById(id);
    if (!task) return null;
    return taskStorage.update(id, { completed: !task.completed });
  },

  incrementPomodoro: (id: string): Task | null => {
    const task = taskStorage.getById(id);
    if (!task) return null;
    return taskStorage.update(id, { pomodoroCount: task.pomodoroCount + 1 });
  },
};

export const pomodoroStorage = {
  getAll: (): PomodoroSession[] => {
    return storage.getData().pomodoroSessions;
  },

  getByTaskId: (taskId: string): PomodoroSession[] => {
    return storage.getData().pomodoroSessions.filter(s => s.taskId === taskId);
  },

  create: (session: Omit<PomodoroSession, 'id' | 'startTime' | 'endTime'>): PomodoroSession => {
    const data = storage.getData();
    const now = new Date().toISOString();
    const newSession: PomodoroSession = {
      ...session,
      id: crypto.randomUUID(),
      startTime: now,
      endTime: now,
    };
    storage.saveData({
      ...data,
      pomodoroSessions: [...data.pomodoroSessions, newSession],
    });
    return newSession;
  },

  update: (id: string, updates: Partial<PomodoroSession>): PomodoroSession | null => {
    const data = storage.getData();
    const index = data.pomodoroSessions.findIndex(s => s.id === id);
    if (index === -1) return null;

    const updated: PomodoroSession = {
      ...data.pomodoroSessions[index],
      ...updates,
    };
    const newSessions = [...data.pomodoroSessions];
    newSessions[index] = updated;
    storage.saveData({ ...data, pomodoroSessions: newSessions });
    return updated;
  },

  delete: (id: string): boolean => {
    const data = storage.getData();
    const newSessions = data.pomodoroSessions.filter(s => s.id !== id);
    if (newSessions.length === data.pomodoroSessions.length) return false;
    storage.saveData({ ...data, pomodoroSessions: newSessions });
    return true;
  },
};

export const settingsStorage = {
  get: (): AppSettings => {
    return storage.getData().settings;
  },

  update: (updates: Partial<AppSettings>): AppSettings => {
    const data = storage.getData();
    const newSettings = { ...data.settings, ...updates };
    storage.saveData({ ...data, settings: newSettings });
    return newSettings;
  },
};
