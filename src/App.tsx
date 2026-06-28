import { useState, useEffect } from 'react';
import { 
  getCategories, 
  getTasks,
  getAllLogs, 
  getLockIns, 
  getSettings, 
  saveCategory, 
  deleteCategory, 
  saveTask,
  deleteTask,
  saveLog, 
  saveLockIn, 
  deleteLockIn, 
  saveSettings, 
  resetDB
} from './utils/db';
import type { Category, Task, DayLog, LockInPeriod, AppSettings } from './utils/db';
import { calculateGeneralStreak, formatDate, addDays } from './utils/streak';
import { seedDemoData } from './utils/seeder';
import { TodayView } from './components/TodayView';
import { LockInView } from './components/LockInView';
import { AnalyticsView } from './components/AnalyticsView';
import { SettingsView } from './components/SettingsView';
import { Flame, Shield, BarChart2, Settings as SettingsIcon } from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState<'today' | 'lockins' | 'analytics' | 'settings'>('today');
  const [categories, setCategories] = useState<Category[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [logs, setLogs] = useState<DayLog[]>([]);
  const [lockins, setLockins] = useState<LockInPeriod[]>([]);
  const [settings, setSettings] = useState<AppSettings>({ lossFraming: true });
  
  // Date configuration
  const [todayStr, setTodayStr] = useState('');
  const [selectedDateStr, setSelectedDateStr] = useState('');

  // 1. Initial Load and Register Service Worker
  useEffect(() => {
    // Register PWA Service Worker
    if ('serviceWorker' in navigator && import.meta.env.PROD) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js')
          .then(reg => console.log('SW Registered successfully:', reg.scope))
          .catch(err => console.error('SW Registration failed:', err));
      });
    }

    // Set today date YYYY-MM-DD
    const today = formatDate(new Date());
    setTodayStr(today);
    setSelectedDateStr(today);

    loadAllData();
  }, []);

  const loadAllData = async () => {
    try {
      const cats = await getCategories();
      const dbTasks = await getTasks();
      const dbLogs = await getAllLogs();
      const dbLockins = await getLockIns();
      const dbSettings = await getSettings();

      setCategories(cats);
      setTasks(dbTasks);
      setLogs(dbLogs);
      setLockins(dbLockins);
      setSettings(dbSettings);

      // If categories is empty, seed a default category and task
      if (cats.length === 0) {
        const defaultCat: Category = {
          id: 'c-default-dsa',
          name: 'DSA Leetcode',
          color: '#00E5FF',
          order: 0,
          active: true,
          createdAt: Date.now()
        };
        await saveCategory(defaultCat);
        setCategories([defaultCat]);

        const defaultTask: Task = {
          id: 't-default-leetcode',
          name: 'Solve 2 Leetcode Problems',
          categoryId: 'c-default-dsa',
          type: 'minutes',
          dailyTarget: 45,
          active: true,
          createdAt: Date.now()
        };
        await saveTask(defaultTask);
        setTasks([defaultTask]);
      }
    } catch (err) {
      console.error('Error loading data from IndexedDB:', err);
    }
  };

  // 2. Log Update Handlers
  const getSelectedLog = (): DayLog => {
    const existing = logs.find(l => l.date === selectedDateStr);
    if (existing) return existing;

    // Construct a default empty log
    return {
      date: selectedDateStr,
      intent: '',
      reflection: '',
      progress: {},
      completed: {}
    };
  };

  const handleUpdateLog = async (updatedLog: DayLog) => {
    // Update State
    const index = logs.findIndex(l => l.date === selectedDateStr);
    let newLogs = [...logs];
    
    if (index >= 0) {
      newLogs[index] = updatedLog;
    } else {
      newLogs.push(updatedLog);
    }
    setLogs(newLogs);

    // Save to DB
    await saveLog(updatedLog);
  };

  const handleChangeDate = (offset: number) => {
    setSelectedDateStr(prev => addDays(prev, offset));
  };

  // 3. Category CRUD handlers
  const handleAddCategory = async (newCat: Category) => {
    const updated = [...categories, newCat];
    setCategories(updated);
    await saveCategory(newCat);
  };

  const handleDeleteCategory = async (id: string) => {
    const updatedCats = categories.filter(c => c.id !== id);
    setCategories(updatedCats);
    await deleteCategory(id);

    // Deleting category should also deactivate or delete tasks in that category
    const updatedTasks = tasks.filter(t => t.categoryId !== id);
    setTasks(updatedTasks);
    // Remove tasks from IndexedDB
    const tasksToDelete = tasks.filter(t => t.categoryId === id);
    for (const t of tasksToDelete) {
      await deleteTask(t.id);
    }
  };

  const handleUpdateCategoryOrder = async (updatedCategories: Category[]) => {
    setCategories(updatedCategories);
    for (const cat of updatedCategories) {
      await saveCategory(cat);
    }
  };

  // 4. Task CRUD handlers
  const handleAddTask = async (newTask: Task) => {
    const updated = [...tasks, newTask];
    setTasks(updated);
    await saveTask(newTask);
  };

  const handleDeleteTask = async (id: string) => {
    const updated = tasks.filter(t => t.id !== id);
    setTasks(updated);
    await deleteTask(id);
  };

  // 5. Lock-In Handlers
  const handleCreateLockIn = async (newLockin: LockInPeriod) => {
    setLockins([...lockins, newLockin]);
    await saveLockIn(newLockin);
  };

  const handleDeleteLockIn = async (id: string) => {
    setLockins(lockins.filter(l => l.id !== id));
    await deleteLockIn(id);
  };

  // 6. Settings Save Handler
  const handleSaveSettings = async (newSettings: AppSettings) => {
    setSettings(newSettings);
    await saveSettings(newSettings);
  };

  const handleToggleLossFraming = async () => {
    const updated = { ...settings, lossFraming: !settings.lossFraming };
    setSettings(updated);
    await saveSettings(updated);
  };

  // 7. Export/Import Backup Engine
  const handleExportData = () => {
    const backupData = {
      categories,
      tasks,
      logs,
      lockins,
      settings,
      exportedAt: Date.now()
    };

    const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `locked_in_backup_${formatDate(new Date())}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportData = async (file: File): Promise<void> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      
      reader.onload = async (e) => {
        try {
          const content = e.target?.result as string;
          const data = JSON.parse(content);
          
          if (!data.categories || !data.tasks || !data.logs || !data.lockins) {
            throw new Error('Invalid backup file schema');
          }

          // Wipes DB
          await resetDB();

          // Restore settings
          if (data.settings) {
            await saveSettings(data.settings);
          }

          // Restore categories
          for (const cat of data.categories) {
            await saveCategory(cat);
          }

          // Restore tasks
          for (const task of data.tasks) {
            await saveTask(task);
          }

          // Restore logs
          for (const log of data.logs) {
            await saveLog(log);
          }

          // Restore lock-ins
          for (const lockin of data.lockins) {
            await saveLockIn(lockin);
          }

          // Reload UI state
          await loadAllData();
          resolve();
        } catch (err) {
          reject(err);
        }
      };

      reader.onerror = () => reject(new Error('File reading failed'));
      reader.readAsText(file);
    });
  };

  // 8. Seed Demo Data Handler
  const handleSeedDemo = async () => {
    await seedDemoData(todayStr);
    await loadAllData();
    setActiveTab('analytics'); // Go straight to Analytics to show off the seeded charts!
  };

  // General Streak Calculation for rendering
  const streakResult = calculateGeneralStreak(logs, tasks, todayStr);
  const currentStreak = streakResult.currentStreak;

  return (
    <div className="app-container">
      
      {/* Header */}
      <header className="app-header">
        <h1 className="logo">
          LOCKED <span>IN</span>
        </h1>
        
        <nav className="main-nav">
          <button 
            className={`nav-btn ${activeTab === 'today' ? 'active' : ''}`}
            onClick={() => setActiveTab('today')}
          >
            <Flame size={16} /> Today
          </button>
          
          <button 
            className={`nav-btn ${activeTab === 'lockins' ? 'active' : ''}`}
            onClick={() => setActiveTab('lockins')}
          >
            <Shield size={16} /> Lock-In
          </button>
          
          <button 
            className={`nav-btn ${activeTab === 'analytics' ? 'active' : ''}`}
            onClick={() => setActiveTab('analytics')}
          >
            <BarChart2 size={16} /> Analytics
          </button>
          
          <button 
            className={`nav-btn ${activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => setActiveTab('settings')}
          >
            <SettingsIcon size={16} /> Settings
          </button>
        </nav>
      </header>

      {/* Main Tab Views */}
      <main className="page-content">
        {activeTab === 'today' && (
          <TodayView
            categories={categories}
            tasks={tasks}
            log={getSelectedLog()}
            onUpdateLog={handleUpdateLog}
            lossFraming={settings.lossFraming}
            onToggleLossFraming={handleToggleLossFraming}
            streakCount={currentStreak}
            currentDateStr={selectedDateStr}
            onChangeDate={handleChangeDate}
            isTodaySelected={selectedDateStr === todayStr}
          />
        )}

        {activeTab === 'lockins' && (
          <LockInView
            categories={categories}
            tasks={tasks}
            lockins={lockins}
            logs={logs}
            onCreateLockIn={handleCreateLockIn}
            onDeleteLockIn={handleDeleteLockIn}
            todayStr={todayStr}
          />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsView
            categories={categories}
            tasks={tasks}
            logs={logs}
            todayStr={todayStr}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            categories={categories}
            tasks={tasks}
            settings={settings}
            onSaveSettings={handleSaveSettings}
            onAddCategory={handleAddCategory}
            onDeleteCategory={handleDeleteCategory}
            onUpdateCategoryOrder={handleUpdateCategoryOrder}
            onAddTask={handleAddTask}
            onDeleteTask={handleDeleteTask}
            onExportData={handleExportData}
            onImportData={handleImportData}
            onSeedDemo={handleSeedDemo}
          />
        )}
      </main>

    </div>
  );
}
