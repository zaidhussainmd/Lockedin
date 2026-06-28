export interface Category {
  id: string;
  name: string;
  color: string;
  order: number;
  active: boolean;
  createdAt: number;
}

export interface Task {
  id: string;
  name: string;
  categoryId: string;
  type: 'minutes' | 'count';
  dailyTarget: number;
  active: boolean;
  createdAt: number;
}

export interface DayLog {
  date: string; // YYYY-MM-DD
  intent: string;
  reflection: string;
  progress: Record<string, number>; // taskId -> logged value (minutes or count)
  completed: Record<string, boolean>; // taskId -> boolean
}

export interface LockInPeriod {
  id: string;
  name: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  requirements: {
    taskId: string;
    minTarget: number;
  }[];
  archived: boolean;
}

export interface AppSettings {
  lossFraming: boolean;
}

const DB_NAME = 'locked_in_db';
const DB_VERSION = 1;

let dbInstance: IDBDatabase | null = null;

export const initDB = (): Promise<IDBDatabase> => {
  if (dbInstance) return Promise.resolve(dbInstance);

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => {
      console.error('Failed to open database');
      reject(request.error);
    };

    request.onsuccess = () => {
      dbInstance = request.result;
      resolve(request.result);
    };

    request.onupgradeneeded = () => {
      const db = request.result;
      
      if (!db.objectStoreNames.contains('categories')) {
        db.createObjectStore('categories', { keyPath: 'id' });
      }
      
      if (!db.objectStoreNames.contains('tasks')) {
        db.createObjectStore('tasks', { keyPath: 'id' });
      }

      if (!db.objectStoreNames.contains('logs')) {
        db.createObjectStore('logs', { keyPath: 'date' });
      }

      if (!db.objectStoreNames.contains('lockins')) {
        db.createObjectStore('lockins', { keyPath: 'id' });
      }

      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings');
      }
    };
  });
};

// Generic helper to run transactions
const getStore = <T>(
  storeName: string, 
  mode: IDBTransactionMode, 
  callback: (store: IDBObjectStore) => IDBRequest
): Promise<T> => {
  return initDB().then((db) => {
    return new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(storeName, mode);
      const store = transaction.objectStore(storeName);
      const request = callback(store);

      request.onsuccess = () => {
        resolve(request.result as T);
      };

      request.onerror = () => {
        reject(request.error);
      };
    });
  });
};

// Categories CRUD
export const getCategories = (): Promise<Category[]> => {
  return initDB().then((db) => {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('categories', 'readonly');
      const store = transaction.objectStore('categories');
      const request = store.getAll();

      request.onsuccess = () => {
        const list = request.result as Category[];
        resolve(list.sort((a, b) => a.order - b.order));
      };

      request.onerror = () => reject(request.error);
    });
  });
};

export const saveCategory = (category: Category): Promise<void> => {
  return getStore<void>('categories', 'readwrite', (store) => store.put(category));
};

export const deleteCategory = (id: string): Promise<void> => {
  return getStore<void>('categories', 'readwrite', (store) => store.delete(id));
};

// Tasks CRUD
export const getTasks = (): Promise<Task[]> => {
  return getStore<Task[]>('tasks', 'readonly', (store) => store.getAll());
};

export const saveTask = (task: Task): Promise<void> => {
  return getStore<void>('tasks', 'readwrite', (store) => store.put(task));
};

export const deleteTask = (id: string): Promise<void> => {
  return getStore<void>('tasks', 'readwrite', (store) => store.delete(id));
};

// Logs CRUD
export const getLog = (date: string): Promise<DayLog | undefined> => {
  return getStore<DayLog | undefined>('logs', 'readonly', (store) => store.get(date));
};

export const getAllLogs = (): Promise<DayLog[]> => {
  return initDB().then((db) => {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('logs', 'readonly');
      const store = transaction.objectStore('logs');
      const request = store.getAll();

      request.onsuccess = () => {
        resolve(request.result as DayLog[]);
      };

      request.onerror = () => reject(request.error);
    });
  });
};

export const saveLog = (log: DayLog): Promise<void> => {
  return getStore<void>('logs', 'readwrite', (store) => store.put(log));
};

// Lock-Ins CRUD
export const getLockIns = (): Promise<LockInPeriod[]> => {
  return getStore<LockInPeriod[]>('lockins', 'readonly', (store) => store.getAll());
};

export const saveLockIn = (lockin: LockInPeriod): Promise<void> => {
  return getStore<void>('lockins', 'readwrite', (store) => store.put(lockin));
};

export const deleteLockIn = (id: string): Promise<void> => {
  return getStore<void>('lockins', 'readwrite', (store) => store.delete(id));
};

// Settings CRUD
export const getSettings = (): Promise<AppSettings> => {
  return initDB().then((db) => {
    return new Promise((resolve) => {
      const transaction = db.transaction('settings', 'readonly');
      const store = transaction.objectStore('settings');
      const request = store.get('app_settings');

      request.onsuccess = () => {
        if (request.result) {
          resolve(request.result as AppSettings);
        } else {
          // Default settings
          resolve({ lossFraming: true });
        }
      };

      request.onerror = () => {
        resolve({ lossFraming: true });
      };
    });
  });
};

export const saveSettings = (settings: AppSettings): Promise<void> => {
  return initDB().then((db) => {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('settings', 'readwrite');
      const store = transaction.objectStore('settings');
      const request = store.put(settings, 'app_settings');

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  });
};

// Clear and reset the database (for debug / seeding)
export const resetDB = (): Promise<void> => {
  return initDB().then((db) => {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['categories', 'tasks', 'logs', 'lockins', 'settings'], 'readwrite');
      
      transaction.objectStore('categories').clear();
      transaction.objectStore('tasks').clear();
      transaction.objectStore('logs').clear();
      transaction.objectStore('lockins').clear();
      transaction.objectStore('settings').clear();

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  });
};
