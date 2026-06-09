import { useState, useEffect, useRef, useCallback } from 'react';
import { Play, Pause, RotateCcw, Settings, Coffee, Zap } from 'lucide-react';
import type { Task, PomodoroSession, AppSettings, PomodoroSettings } from '../types';
import { TASKS_KEY, SESSIONS_KEY, SETTINGS_KEY } from '../utils/storage';
import { useLocalStorage } from '../hooks/useLocalStorage';

interface PomodoroTimerProps {
  selectedTask?: Task;
}

type TimerMode = 'work' | 'break';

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

interface TimerStateRef {
  mode: TimerMode;
  selectedTask?: Task;
  workDuration: number;
  breakDuration: number;
  soundEnabled: boolean;
}

export default function PomodoroTimer({ selectedTask }: PomodoroTimerProps) {
  const [mode, setMode] = useState<TimerMode>('work');
  const [isRunning, setIsRunning] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [settings, setSettings] = useLocalStorage<AppSettings>(SETTINGS_KEY, defaultSettings);
  const [sessions, setSessions] = useLocalStorage<PomodoroSession[]>(SESSIONS_KEY, []);
  const [tasks, setTasks] = useLocalStorage<Task[]>(TASKS_KEY, []);

  const [draftSettings, setDraftSettings] = useState<PomodoroSettings>(settings.pomodoro);

  const workDuration = settings.pomodoro.workDuration;
  const breakDuration = settings.pomodoro.breakDuration;
  const soundEnabled = settings.pomodoro.soundEnabled;

  const [timeLeft, setTimeLeft] = useState(workDuration * 60);
  const intervalRef = useRef<number | null>(null);
  const timerStateRef = useRef<TimerStateRef>({
    mode,
    selectedTask,
    workDuration,
    breakDuration,
    soundEnabled,
  });

  useEffect(() => {
    timerStateRef.current = { mode, selectedTask, workDuration, breakDuration, soundEnabled };
  }, [mode, selectedTask, workDuration, breakDuration, soundEnabled]);

  const handleOpenSettings = () => {
    setDraftSettings(settings.pomodoro);
    setShowSettings(true);
  };

  const handleSaveSettings = () => {
    setSettings(prev => ({
      ...prev,
      pomodoro: draftSettings,
    }));
    setShowSettings(false);
    setIsRunning(false);
    setTimeLeft((mode === 'work' ? draftSettings.workDuration : draftSettings.breakDuration) * 60);
  };

  const handleCancelSettings = () => {
    setDraftSettings(settings.pomodoro);
    setShowSettings(false);
  };

  const playNotificationSound = useCallback(() => {
    if (!timerStateRef.current.soundEnabled) return;

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const audioContext = new AudioCtx();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);

    oscillator.frequency.value = 800;
    oscillator.type = 'sine';
    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);

    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.5);
  }, []);

  const handleTimerComplete = useCallback(() => {
    setIsRunning(false);
    playNotificationSound();

    const { mode: currentMode, selectedTask: currentTask, workDuration: currentWorkDuration, breakDuration: currentBreakDuration } = timerStateRef.current;

    if (currentMode === 'work' && currentTask) {
      setTasks(prev => prev.map(t =>
        t.id === currentTask.id
          ? { ...t, pomodoroCount: t.pomodoroCount + 1, updatedAt: new Date().toISOString() }
          : t
      ));

      const now = new Date().toISOString();
      const newSession: PomodoroSession = {
        id: crypto.randomUUID(),
        taskId: currentTask.id,
        startTime: now,
        endTime: now,
        duration: currentWorkDuration * 60,
        type: 'work',
      };
      setSessions(prev => [...prev, newSession]);
    }

    if (currentMode === 'work') {
      if (confirm('工作时间结束！是否开始休息？')) {
        setMode('break');
        setTimeLeft(currentBreakDuration * 60);
      }
    } else {
      if (confirm('休息时间结束！是否开始工作？')) {
        setMode('work');
        setTimeLeft(currentWorkDuration * 60);
      }
    }
  }, [playNotificationSound, setTasks, setSessions]);

  useEffect(() => {
    if (isRunning) {
      intervalRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            handleTimerComplete();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [isRunning, handleTimerComplete]);

  const totalSessions = sessions.filter(s => s.type === 'work').length;

  const handleStart = () => {
    setIsRunning(true);
  };

  const handlePause = () => {
    setIsRunning(false);
  };

  const handleReset = () => {
    setIsRunning(false);
    setTimeLeft(mode === 'work' ? workDuration * 60 : breakDuration * 60);
  };

  const handleModeChange = (newMode: TimerMode) => {
    setMode(newMode);
    setIsRunning(false);
    setTimeLeft(newMode === 'work' ? workDuration * 60 : breakDuration * 60);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const progress = ((mode === 'work' ? workDuration * 60 : breakDuration * 60) - timeLeft) / (mode === 'work' ? workDuration * 60 : breakDuration * 60) * 100;

  const currentTask = selectedTask || tasks.find(t => !t.completed);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">番茄钟</h2>
          <p className="text-slate-500 mt-1">
            今日已完成 {totalSessions} 个番茄钟
          </p>
        </div>
        <button
          onClick={handleOpenSettings}
          className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
        >
          <Settings className="w-5 h-5 text-slate-600" />
        </button>
      </div>

      {showSettings && (
        <div className="card p-6 animate-slide-up">
          <h3 className="font-semibold text-slate-900 mb-4">设置</h3>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                工作时长（分钟）
              </label>
              <input
                type="number"
                value={draftSettings.workDuration}
                onChange={(e) => {
                  const numValue = parseInt(e.target.value);
                  if (!isNaN(numValue) && numValue >= 1 && numValue <= 60) {
                    setDraftSettings(prev => ({ ...prev, workDuration: numValue }));
                  }
                }}
                className="input"
                min="1"
                max="60"
                step="1"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                休息时长（分钟）
              </label>
              <input
                type="number"
                value={draftSettings.breakDuration}
                onChange={(e) => {
                  const numValue = parseInt(e.target.value);
                  if (!isNaN(numValue) && numValue >= 1 && numValue <= 30) {
                    setDraftSettings(prev => ({ ...prev, breakDuration: numValue }));
                  }
                }}
                className="input"
                min="1"
                max="30"
                step="1"
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-700">提示音</span>
              <button
                onClick={() => setDraftSettings(prev => ({ ...prev, soundEnabled: !prev.soundEnabled }))}
                className={`relative w-12 h-6 rounded-full transition-colors ${
                  draftSettings.soundEnabled ? 'bg-primary-500' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${
                    draftSettings.soundEnabled ? 'left-7' : 'left-1'
                  }`}
                />
              </button>
            </div>
            <div className="flex gap-3 pt-2">
              <button
                onClick={handleCancelSettings}
                className="flex-1 btn btn-secondary"
              >
                取消
              </button>
              <button
                onClick={handleSaveSettings}
                className="flex-1 btn btn-primary"
              >
                保存
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="card p-8">
        <div className="flex justify-center gap-4 mb-8">
          <button
            onClick={() => handleModeChange('work')}
            className={`flex items-center gap-2 px-6 py-3 rounded-xl font-medium transition-all ${
              mode === 'work'
                ? 'bg-gradient-to-r from-primary-500 to-primary-600 text-white shadow-glow'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Zap className="w-5 h-5" />
            工作
          </button>
          <button
            onClick={() => handleModeChange('break')}
            className={`flex items-center gap-2 px-6 py-3 rounded-xl font-medium transition-all ${
              mode === 'break'
                ? 'bg-gradient-to-r from-secondary-500 to-secondary-600 text-white shadow-glow'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Coffee className="w-5 h-5" />
            休息
          </button>
        </div>

        <div className="relative mb-8">
          <div className="w-64 h-64 mx-auto relative">
            <svg className="w-full h-full transform -rotate-90">
              <circle
                cx="128"
                cy="128"
                r="120"
                fill="none"
                stroke="#e2e8f0"
                strokeWidth="8"
              />
              <circle
                cx="128"
                cy="128"
                r="120"
                fill="none"
                stroke={mode === 'work' ? '#0ea5e9' : '#eab308'}
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={`${progress * 7.54} 754`}
                className="transition-all duration-1000 ease-out"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <div className="text-6xl font-bold text-slate-900 tabular-nums">
                {formatTime(timeLeft)}
              </div>
              <div className="text-sm text-slate-500 mt-2">
                {mode === 'work' ? '专注时间' : '休息时间'}
              </div>
            </div>
          </div>
        </div>

        {currentTask && (
          <div className="text-center mb-6 p-4 bg-primary-50 rounded-xl">
            <p className="text-sm text-primary-600 font-medium">当前任务</p>
            <p className="text-lg font-semibold text-primary-900 mt-1">{currentTask.title}</p>
          </div>
        )}

        <div className="flex justify-center gap-4">
          {!isRunning ? (
            <button
              onClick={handleStart}
              className="btn btn-primary flex items-center gap-2 px-8"
            >
              <Play className="w-5 h-5" />
              开始
            </button>
          ) : (
            <button
              onClick={handlePause}
              className="btn btn-secondary flex items-center gap-2 px-8"
            >
              <Pause className="w-5 h-5" />
              暂停
            </button>
          )}
          <button
            onClick={handleReset}
            className="btn btn-secondary flex items-center gap-2 px-8"
          >
            <RotateCcw className="w-5 h-5" />
            重置
          </button>
        </div>
      </div>
    </div>
  );
}
