import { saveCategory, saveTask, saveLog, saveLockIn, resetDB } from './db';
import type { Category, Task, DayLog, LockInPeriod } from './db';
import { addDays, parseDate } from './streak';

const INTENTS = [
  'Focus on DSA trees and gym leg day',
  'Implement authentication router and write unit tests',
  'Freelance landing page layout and spiritual reading',
  'DSA graphs exploration and refactor state management',
  'Optimize bundle sizes and complete freelancers feedback loop',
  'Review system design concepts and complete pushups workout',
  'Fix mobile layout responsiveness and do 2 core Leetcode questions',
  'Gym pull day and write blog post outline',
  'Clean database wrappers and optimize queries',
  'Read documentation on service workers and test offline states'
];

const REFLECTIONS = [
  'Got through everything. DSA trees are clicking now. Gym was intense.',
  'Auth router took longer than expected, but unit tests are passing.',
  'Daily zikr completed. Landing page draft completed and sent to client.',
  'Graphs are tricky. Graph DFS/BFS completed. Code feels clean.',
  'Bundle sizes optimized by 25%. Freelance client approved mockups.',
  'Gym push day was solid. System design scaling principles understood.',
  'Responsive fixes done. Leetcode questions completed in under an hour.',
  'Pull day done. Gym PR hit. Blog post outline is written.',
  'Cleaned up index transactions. Speed increased by 10%.',
  'Service worker is registering correctly and fetching offline assets.'
];

export const seedDemoData = async (todayStr: string): Promise<void> => {
  // 1. Reset database
  await resetDB();

  const timeAgo190 = parseDate(todayStr).getTime() - 190 * 24 * 60 * 60 * 1000;

  // 2. Define Categories
  const categories: Category[] = [
    {
      id: 'c-dsa',
      name: 'DSA Practice',
      color: '#00E5FF', // Cyber Cyan
      order: 0,
      active: true,
      createdAt: timeAgo190
    },
    {
      id: 'c-spiritual',
      name: 'Spiritual',
      color: '#F2A93B', // Amber
      order: 1,
      active: true,
      createdAt: timeAgo190
    },
    {
      id: 'c-fitness',
      name: 'Fitness',
      color: '#3DDC84', // Emerald Green
      order: 2,
      active: true,
      createdAt: timeAgo190
    },
    {
      id: 'c-work',
      name: 'Work',
      color: '#C77DFF', // Purple
      order: 3,
      active: true,
      createdAt: timeAgo190
    }
  ];

  for (const cat of categories) {
    await saveCategory(cat);
  }

  // 3. Define Tasks under Categories (mixed minutes and count)
  const tasks: Task[] = [
    {
      id: 't-leetcode',
      name: 'Leetcode Coding',
      categoryId: 'c-dsa',
      type: 'minutes',
      dailyTarget: 60,
      active: true,
      createdAt: timeAgo190
    },
    {
      id: 't-zikr',
      name: 'Daily Zikr',
      categoryId: 'c-spiritual',
      type: 'count',
      dailyTarget: 100,
      active: true,
      createdAt: timeAgo190
    },
    {
      id: 't-quran',
      name: 'Quran Reading',
      categoryId: 'c-spiritual',
      type: 'minutes',
      dailyTarget: 20,
      active: true,
      createdAt: timeAgo190
    },
    {
      id: 't-pushups',
      name: 'Pushups Workout',
      categoryId: 'c-fitness',
      type: 'count',
      dailyTarget: 50,
      active: true,
      createdAt: timeAgo190
    },
    {
      id: 't-gym',
      name: 'Gym Training',
      categoryId: 'c-fitness',
      type: 'minutes',
      dailyTarget: 45,
      active: true,
      createdAt: timeAgo190
    },
    {
      id: 't-freelance',
      name: 'Freelance Client Work',
      categoryId: 'c-work',
      type: 'minutes',
      dailyTarget: 90,
      active: true,
      createdAt: timeAgo190
    }
  ];

  for (const task of tasks) {
    await saveTask(task);
  }

  // 4. Generate 180 days of historical logs
  const startDateStr = addDays(todayStr, -180);
  
  for (let i = 0; i <= 180; i++) {
    const currentDateStr = addDays(startDateStr, i);
    const isToday = currentDateStr === todayStr;

    let intent = '';
    let reflection = '';
    const progress: Record<string, number> = {};
    const completed: Record<string, boolean> = {};

    if (!isToday) {
      intent = INTENTS[i % INTENTS.length];
      reflection = REFLECTIONS[i % REFLECTIONS.length];

      // Simulated completion states
      let dayCompleted = true;
      if (i >= 46 && i <= 50) {
        dayCompleted = (i !== 47 && i !== 49); // Streak breaks
      } else if (i >= 121 && i <= 175) {
        if (i === 130 || i === 145 || i === 160) {
          dayCompleted = false; // Grace days
        }
      } else if (i >= 176 && i < 180) {
        if (i === 177) {
          dayCompleted = false; // Grace day
        }
      }

      for (const task of tasks) {
        if (dayCompleted) {
          progress[task.id] = task.dailyTarget + Math.floor(Math.random() * 20);
          completed[task.id] = true;
        } else {
          const hitTask = Math.random() > 0.4;
          if (hitTask) {
            progress[task.id] = task.dailyTarget + Math.floor(Math.random() * 10);
            completed[task.id] = true;
          } else {
            progress[task.id] = Math.floor(task.dailyTarget * 0.3); // under target
            completed[task.id] = false;
          }
        }
      }
    } else {
      // Today: log some progress but not fully finished
      intent = 'Refactor Locked In to support task hierarchy and counts';
      progress['t-leetcode'] = 75; // Hit!
      completed['t-leetcode'] = true;
      
      progress['t-zikr'] = 120; // Hit!
      completed['t-zikr'] = true;

      progress['t-quran'] = 0; // Not finished
      completed['t-quran'] = false;

      progress['t-pushups'] = 30; // Not finished (30/50)
      completed['t-pushups'] = false;

      progress['t-gym'] = 0;
      completed['t-gym'] = false;

      progress['t-freelance'] = 0;
      completed['t-freelance'] = false;
    }

    const dayLog: DayLog = {
      date: currentDateStr,
      intent,
      reflection,
      progress,
      completed
    };

    await saveLog(dayLog);
  }

  // 5. Create Lock-In Periods
  // Lock-In 1 (Completed): "Summer Code Jam" (from 4 weeks ago to 1 week ago)
  const lockIn1: LockInPeriod = {
    id: 'summer-jam',
    name: 'Summer Code Jam',
    startDate: addDays(todayStr, -28),
    endDate: addDays(todayStr, -7),
    requirements: [
      { taskId: 't-leetcode', minTarget: 60 },
      { taskId: 't-freelance', minTarget: 90 }
    ],
    archived: false
  };
  await saveLockIn(lockIn1);

  // Lock-In 2 (Active): "Finals Lock-In" (starts 5 days ago, ends 10 days from now)
  const lockIn2: LockInPeriod = {
    id: 'finals-lockin',
    name: 'Finals Lock-In',
    startDate: addDays(todayStr, -5),
    endDate: addDays(todayStr, 10),
    requirements: [
      { taskId: 't-leetcode', minTarget: 90 },
      { taskId: 't-pushups', minTarget: 50 }
    ],
    archived: false
  };
  await saveLockIn(lockIn2);
};
