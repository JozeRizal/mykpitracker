/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Check, Trash2, Plus, Calendar, CheckCircle2, Circle, Download } from 'lucide-react';

// --- Types ---
interface Task {
  id: string;
  text: string;
  isCompleted: boolean;
}

// --- Custom Hook for LocalStorage ---
function useLocalStorage<T>(key: string, initialValue: T): [T, (value: T | ((val: T) => T)) => void] {
  // Get from local storage then parse stored json or return initialValue
  const readValue = (): T => {
    if (typeof window === 'undefined') {
      return initialValue;
    }
    try {
      const item = window.localStorage.getItem(key);
      return item ? (JSON.parse(item) as T) : initialValue;
    } catch (error) {
      console.warn(`Error reading localStorage key "${key}":`, error);
      return initialValue;
    }
  };

  const [storedValue, setStoredValue] = useState<T>(readValue);

  const setValue = (value: T | ((val: T) => T)) => {
    try {
      const valueToStore = value instanceof Function ? value(storedValue) : value;
      setStoredValue(valueToStore);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(key, JSON.stringify(valueToStore));
      }
    } catch (error) {
      console.warn(`Error setting localStorage key "${key}":`, error);
    }
  };

  return [storedValue, setValue];
}

// --- Helper to get today's date string (YYYY-MM-DD) ---
const getTodayDateString = () => {
  const date = new Date();
  return date.toISOString().split('T')[0];
};

// --- Helper to format date for display ---
const formatDateDisplay = () => {
  const date = new Date();
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
};

export default function App() {
  // --- State ---
  const [tasks, setTasks] = useLocalStorage<Task[]>('kpi-tasks', []);
  const [lastOpenedDate, setLastOpenedDate] = useLocalStorage<string>('kpi-last-date', getTodayDateString());
  const [newTaskText, setNewTaskText] = useState('');
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isInstallable, setIsInstallable] = useState(false);

  // --- PWA Install Logic ---
  useEffect(() => {
    const handleBeforeInstallPrompt = (e: any) => {
      // Prevent the mini-infobar from appearing on mobile
      e.preventDefault();
      // Stash the event so it can be triggered later.
      setDeferredPrompt(e);
      setIsInstallable(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;

    // Show the install prompt
    deferredPrompt.prompt();

    // Wait for the user to respond to the prompt
    const { outcome } = await deferredPrompt.userChoice;
    console.log(`User response to the install prompt: ${outcome}`);

    // We've used the prompt, and can't use it again, throw it away
    setDeferredPrompt(null);
    setIsInstallable(false);
  };

  // --- Daily Auto-Reset Logic ---
  useEffect(() => {
    const today = getTodayDateString();
    if (lastOpenedDate !== today) {
      // It's a new day! Reset all tasks to incomplete
      setTasks((prevTasks) => prevTasks.map((t) => ({ ...t, isCompleted: false })));
      setLastOpenedDate(today);
    }
  }, [lastOpenedDate, setLastOpenedDate, setTasks]);

  // --- Actions ---
  const addTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskText.trim()) return;

    const newTask: Task = {
      id: crypto.randomUUID(),
      text: newTaskText.trim(),
      isCompleted: false,
    };

    setTasks((prev) => [...prev, newTask]);
    setNewTaskText('');
  };

  const toggleTask = (id: string) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, isCompleted: !t.isCompleted } : t))
    );
  };

  const deleteTask = (id: string) => {
    // Removed window.confirm as it can be problematic in some mobile/webview environments
    // and can make the app feel unresponsive if the dialog is blocked.
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  // --- Derived State ---
  const completedCount = tasks.filter((t) => t.isCompleted).length;
  const totalCount = tasks.length;
  const progressPercentage = totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100);
  const isAllCompleted = totalCount > 0 && completedCount === totalCount;

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 font-sans pb-24">
      {/* --- Header --- */}
      <header className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-md mx-auto px-4 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-gray-800 tracking-tight">KPI Tracker</h1>
            <div className="flex items-center text-sm text-gray-500 mt-1">
              <Calendar className="w-3 h-3 mr-1.5" />
              <span>{formatDateDisplay()}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isInstallable && (
              <button
                onClick={handleInstallClick}
                className="bg-blue-600 text-white p-2 rounded-full shadow-md hover:bg-blue-700 transition-colors"
                aria-label="Install App"
                title="Install App"
              >
                <Download className="w-4 h-4" />
              </button>
            )}
            <div className="bg-blue-50 text-blue-600 px-3 py-1 rounded-full text-xs font-semibold">
              {completedCount}/{totalCount} Selesai
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 py-6 space-y-6">
        {/* --- Progress Section --- */}
        <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
          <div className="flex justify-between items-end mb-2">
            <span className="text-sm font-medium text-gray-500">Progress Harian</span>
            <span className={`text-2xl font-bold ${isAllCompleted ? 'text-green-600' : 'text-blue-600'}`}>
              {progressPercentage}%
            </span>
          </div>
          
          {/* Progress Bar */}
          <div className="h-3 w-full bg-gray-100 rounded-full overflow-hidden">
            <div 
              className={`h-full transition-all duration-500 ease-out rounded-full ${
                isAllCompleted ? 'bg-green-500' : 'bg-blue-500'
              }`}
              style={{ width: `${progressPercentage}%` }}
            />
          </div>
          
          {isAllCompleted && (
            <div className="mt-3 text-center text-sm text-green-600 font-medium bg-green-50 py-2 rounded-lg animate-in fade-in slide-in-from-bottom-2">
              🎉 Semua tugas selesai! Kerja bagus.
            </div>
          )}
        </div>

        {/* --- Task List --- */}
        <div className="space-y-3">
          {tasks.length === 0 ? (
            <div className="text-center py-10 text-gray-400">
              <p>Belum ada tugas.</p>
              <p className="text-sm">Tambahkan tugas baru di bawah.</p>
            </div>
          ) : (
            tasks.map((task) => (
              <div
                key={task.id}
                className={`group flex items-center justify-between p-4 bg-white rounded-xl shadow-sm border transition-all ${
                  task.isCompleted 
                    ? 'border-green-100 bg-green-50/30' 
                    : 'border-gray-100 hover:border-blue-200'
                }`}
              >
                <div 
                  className="flex items-center flex-1 cursor-pointer" 
                  onClick={() => toggleTask(task.id)}
                >
                  <div className={`flex-shrink-0 mr-3 transition-colors ${
                    task.isCompleted ? 'text-green-500' : 'text-gray-300 group-hover:text-blue-400'
                  }`}>
                    {task.isCompleted ? (
                      <CheckCircle2 className="w-6 h-6 fill-green-100" />
                    ) : (
                      <Circle className="w-6 h-6" />
                    )}
                  </div>
                  <span className={`text-sm font-medium transition-all ${
                    task.isCompleted ? 'text-gray-400 line-through' : 'text-gray-700'
                  }`}>
                    {task.text}
                  </span>
                </div>
                
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteTask(task.id);
                  }}
                  className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors relative z-10"
                  aria-label="Delete task"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </main>

      {/* --- Add Task Form (Fixed Bottom) --- */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 p-4 pb-6 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)]">
        <div className="max-w-md mx-auto">
          <form onSubmit={addTask} className="flex gap-2">
            <input
              type="text"
              value={newTaskText}
              onChange={(e) => setNewTaskText(e.target.value)}
              placeholder="Tambah tugas baru..."
              className="flex-1 bg-gray-100 text-gray-900 placeholder-gray-500 border-0 rounded-xl px-4 py-3 focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all outline-none"
            />
            <button
              type="submit"
              disabled={!newTaskText.trim()}
              className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white p-3 rounded-xl transition-colors shadow-lg shadow-blue-200"
            >
              <Plus className="w-6 h-6" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
