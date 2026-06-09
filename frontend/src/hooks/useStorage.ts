import { useSyncExternalStore } from 'react';
import { storage, subscribeStorage } from '../utils/storage';
import type { Task, PomodoroSession, AppSettings } from '../types';

// 通用：订阅整个 storage 状态
const subscribe = (listener: () => void) => subscribeStorage(listener);

export function useTasks(): Task[] {
  return useSyncExternalStore(
    subscribe,
    () => storage.getData().tasks,
  );
}

export function usePomodoroSessions(): PomodoroSession[] {
  return useSyncExternalStore(
    subscribe,
    () => storage.getData().pomodoroSessions,
  );
}

export function useSettings(): AppSettings {
  return useSyncExternalStore(
    subscribe,
    () => storage.getData().settings,
  );
}
