import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { ReactNode } from 'react';
import type { Task, PomodoroSession, AppSettings } from '../types';
import { storage, taskStorage, pomodoroStorage, settingsStorage } from '../utils/storage';

interface AppState {
  tasks: Task[];
  pomodoroSessions: PomodoroSession[];
  settings: AppSettings;
  selectedTaskId?: string;
}

interface AppStateContextType extends AppState {
  refreshTasks: () => void;
  refreshPomodoroSessions: () => void;
  refreshSettings: () => void;
  refreshAll: () => void;
  selectTask: (taskId?: string) => void;
  createTask: (task: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>) => Task;
  updateTask: (id: string, updates: Partial<Task>) => Task | null;
  deleteTask: (id: string) => boolean;
  toggleTaskComplete: (id: string) => Task | null;
  incrementPomodoro: (id: string) => Task | null;
  createPomodoroSession: (session: Omit<PomodoroSession, 'id' | 'startTime' | 'endTime'>) => PomodoroSession;
  updateSettings: (updates: Partial<AppSettings>) => AppSettings;
}

const AppStateContext = createContext<AppStateContextType | undefined>(undefined);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [pomodoroSessions, setPomodoroSessions] = useState<PomodoroSession[]>([]);
  const [settings, setSettings] = useState<AppSettings>(storage.getData().settings);
  const [selectedTaskId, setSelectedTaskId] = useState<string | undefined>();

  useEffect(() => {
    const data = storage.getData();
    setTasks(data.tasks);
    setPomodoroSessions(data.pomodoroSessions);
    setSettings(data.settings);
  }, []);

  const refreshTasks = useCallback(() => {
    setTasks(taskStorage.getAll());
  }, []);

  const refreshPomodoroSessions = useCallback(() => {
    setPomodoroSessions(pomodoroStorage.getAll());
  }, []);

  const refreshSettings = useCallback(() => {
    setSettings(settingsStorage.get());
  }, []);

  const refreshAll = useCallback(() => {
    const data = storage.getData();
    setTasks(data.tasks);
    setPomodoroSessions(data.pomodoroSessions);
    setSettings(data.settings);
  }, []);

  const selectTask = useCallback((taskId?: string) => {
    setSelectedTaskId(taskId);
  }, []);

  const createTask = useCallback((task: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>) => {
    const newTask = taskStorage.create(task);
    refreshTasks();
    return newTask;
  }, [refreshTasks]);

  const updateTask = useCallback((id: string, updates: Partial<Task>) => {
    const result = taskStorage.update(id, updates);
    refreshTasks();
    return result;
  }, [refreshTasks]);

  const deleteTask = useCallback((id: string) => {
    const result = taskStorage.delete(id);
    refreshTasks();
    return result;
  }, [refreshTasks]);

  const toggleTaskComplete = useCallback((id: string) => {
    const result = taskStorage.toggleComplete(id);
    refreshTasks();
    return result;
  }, [refreshTasks]);

  const incrementPomodoro = useCallback((id: string) => {
    const result = taskStorage.incrementPomodoro(id);
    refreshTasks();
    return result;
  }, [refreshTasks]);

  const createPomodoroSession = useCallback((session: Omit<PomodoroSession, 'id' | 'startTime' | 'endTime'>) => {
    const newSession = pomodoroStorage.create(session);
    refreshPomodoroSessions();
    return newSession;
  }, [refreshPomodoroSessions]);

  const updateSettings = useCallback((updates: Partial<AppSettings>) => {
    const result = settingsStorage.update(updates);
    refreshSettings();
    return result;
  }, [refreshSettings]);

  const value: AppStateContextType = {
    tasks,
    pomodoroSessions,
    settings,
    selectedTaskId,
    refreshTasks,
    refreshPomodoroSessions,
    refreshSettings,
    refreshAll,
    selectTask,
    createTask,
    updateTask,
    deleteTask,
    toggleTaskComplete,
    incrementPomodoro,
    createPomodoroSession,
    updateSettings,
  };

  return (
    <AppStateContext.Provider value={value}>
      {children}
    </AppStateContext.Provider>
  );
}

export function useAppState() {
  const context = useContext(AppStateContext);
  if (context === undefined) {
    throw new Error('useAppState must be used within an AppStateProvider');
  }
  return context;
}
