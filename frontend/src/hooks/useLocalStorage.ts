import { useState, useCallback, useEffect, useRef } from 'react';

export function useLocalStorage<T>(key: string, initialValue: T): [T, (value: T | ((prev: T) => T)) => void] {
  const [storedValue, setStoredValue] = useState<T>(() => {
    try {
      const item = localStorage.getItem(key);
      return item ? (JSON.parse(item) as T) : initialValue;
    } catch {
      return initialValue;
    }
  });

  const selfUpdateRef = useRef(false);

  const setValue = useCallback((value: T | ((prev: T) => T)) => {
    selfUpdateRef.current = true;
    setStoredValue(prev => {
      const valueToStore = value instanceof Function ? value(prev) : value;
      try {
        localStorage.setItem(key, JSON.stringify(valueToStore));
        window.dispatchEvent(new CustomEvent('local-storage-change', { detail: { key } }));
      } catch {
        /* storage quota exceeded */
      }
      return valueToStore;
    });
  }, [key]);

  useEffect(() => {
    const handleStorageEvent = (e: StorageEvent) => {
      if (e.key === key && e.newValue !== null) {
        try {
          setStoredValue(JSON.parse(e.newValue) as T);
        } catch {
          /* ignore parse errors from other tabs */
        }
      }
    };

    const handleCustomEvent = (e: Event) => {
      if (selfUpdateRef.current) {
        selfUpdateRef.current = false;
        return;
      }
      const detail = (e as CustomEvent).detail;
      if (detail?.key === key) {
        try {
          const item = localStorage.getItem(key);
          if (item) setStoredValue(JSON.parse(item) as T);
        } catch {
          /* ignore parse errors from cross-component sync */
        }
      }
    };

    window.addEventListener('storage', handleStorageEvent);
    window.addEventListener('local-storage-change', handleCustomEvent);
    return () => {
      window.removeEventListener('storage', handleStorageEvent);
      window.removeEventListener('local-storage-change', handleCustomEvent);
    };
  }, [key]);

  return [storedValue, setValue];
}
