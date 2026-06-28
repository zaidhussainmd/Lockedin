import type { Task, DayLog, LockInPeriod } from './db';

// Helper to format date as YYYY-MM-DD in local time
export const formatDate = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

// Helper to parse YYYY-MM-DD to Date in local time
export const parseDate = (dateStr: string): Date => {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
};

// Add days to date string
export const addDays = (dateStr: string, days: number): string => {
  const d = parseDate(dateStr);
  d.setDate(d.getDate() + days);
  return formatDate(d);
};

// Difference in days between two date strings (b - a)
export const diffDays = (dateStrA: string, dateStrB: string): number => {
  const tA = parseDate(dateStrA).getTime();
  const tB = parseDate(dateStrB).getTime();
  return Math.round((tB - tA) / (1000 * 60 * 60 * 24));
};

export type DayStatus = 'success' | 'grace' | 'broken' | 'empty' | 'in-progress';

export interface StreakResult {
  currentStreak: number;
  longestStreak: number;
  dayStatuses: Record<string, DayStatus>;
  graceDaysUsed: string[];
}

/**
 * Checks if a daily log has met the completion criteria for all relevant tasks.
 * A task is relevant if it is active and was created before or on the log date.
 */
export const isGeneralDayCompleted = (
  log: DayLog | undefined,
  tasks: Task[],
  dateStr: string
): boolean => {
  if (!log) return false;

  const dateTimestamp = parseDate(dateStr).getTime() + (24 * 60 * 60 * 1000 - 1); // End of day
  const relevantTasks = tasks.filter(
    (t) => t.active && t.createdAt <= dateTimestamp
  );

  // If no tasks were active yet, check if they checked off anything.
  if (relevantTasks.length === 0) {
    const completedValues = Object.values(log.completed);
    return completedValues.length > 0 && completedValues.every(Boolean);
  }

  return relevantTasks.every((task) => log.completed[task.id] === true);
};

/**
 * Checks if a daily log has met the completion criteria for a Lock-In Period.
 */
export const isLockInDayCompleted = (
  log: DayLog | undefined,
  lockin: LockInPeriod
): boolean => {
  if (!log) return false;
  return lockin.requirements.every((req) => {
    const progressVal = log.progress[req.taskId] || 0;
    return progressVal >= req.minTarget;
  });
};

/**
 * Generic streak calculator that processes days chronologically.
 */
export const calculateStreakGeneric = (
  startDateStr: string,
  endDateStr: string,
  checkCompleted: (dateStr: string) => boolean
): StreakResult => {
  const dayStatuses: Record<string, DayStatus> = {};
  const graceDaysUsed: string[] = [];

  let longestStreak = 0;
  let currentStreakDays: string[] = [];

  const totalDays = diffDays(startDateStr, endDateStr) + 1;
  if (totalDays <= 0) {
    return { currentStreak: 0, longestStreak: 0, dayStatuses, graceDaysUsed };
  }

  for (let i = 0; i < totalDays; i++) {
    const dStr = addDays(startDateStr, i);
    const isCompleted = checkCompleted(dStr);

    if (dStr === endDateStr) {
      // Evaluate today
      if (isCompleted) {
        dayStatuses[dStr] = 'success';
        currentStreakDays.push(dStr);
      } else {
        // Today is not completed yet, but since it is today, we don't break the streak.
        // It stays as 'in-progress'.
        dayStatuses[dStr] = 'in-progress';
      }
    } else {
      // Past day
      if (isCompleted) {
        dayStatuses[dStr] = 'success';
        currentStreakDays.push(dStr);
      } else {
        // Missed day. Check if we can use a grace day.
        const hasGraceInLast6Days = currentStreakDays.some((day) => {
          return dayStatuses[day] === 'grace' && diffDays(day, dStr) <= 6;
        });

        if (!hasGraceInLast6Days) {
          dayStatuses[dStr] = 'grace';
          graceDaysUsed.push(dStr);
          currentStreakDays.push(dStr);
        } else {
          dayStatuses[dStr] = 'broken';
          longestStreak = Math.max(longestStreak, currentStreakDays.length);
          currentStreakDays = [];
        }
      }
    }
  }

  longestStreak = Math.max(longestStreak, currentStreakDays.length);

  return {
    currentStreak: currentStreakDays.length,
    longestStreak,
    dayStatuses,
    graceDaysUsed,
  };
};

/**
 * Calculates general streaks from the logs.
 */
export const calculateGeneralStreak = (
  logs: DayLog[],
  tasks: Task[],
  todayStr: string
): StreakResult => {
  if (logs.length === 0) {
    return { currentStreak: 0, longestStreak: 0, dayStatuses: {}, graceDaysUsed: [] };
  }

  // Find the earliest date with at least one logged or completed item
  const sortedLogs = [...logs].sort((a, b) => a.date.localeCompare(b.date));
  const firstCompletedLog = sortedLogs.find((l) => {
    return Object.values(l.completed).some(Boolean) || Object.values(l.progress).some(m => m > 0);
  });

  if (!firstCompletedLog) {
    return { currentStreak: 0, longestStreak: 0, dayStatuses: {}, graceDaysUsed: [] };
  }

  const startDateStr = firstCompletedLog.date;

  // If today is before the start date, adjust todayStr
  const finalTodayStr = todayStr.localeCompare(startDateStr) < 0 ? startDateStr : todayStr;

  const logsMap = new Map(logs.map((l) => [l.date, l]));

  return calculateStreakGeneric(startDateStr, finalTodayStr, (dStr) => {
    const log = logsMap.get(dStr);
    return isGeneralDayCompleted(log, tasks, dStr);
  });
};

/**
 * Calculates Lock-In streaks for a specific lock-in period.
 */
export const calculateLockInStreak = (
  lockin: LockInPeriod,
  logs: DayLog[],
  todayStr: string
): StreakResult => {
  const { startDate, endDate } = lockin;
  const logsMap = new Map(logs.map((l) => [l.date, l]));

  // Cap evaluation up to today or end date of lock-in, whichever is earlier
  const evalEndStr = todayStr.localeCompare(endDate) < 0 ? todayStr : endDate;

  // If lock-in hasn't started yet relative to evaluation end
  if (evalEndStr.localeCompare(startDate) < 0) {
    return { currentStreak: 0, longestStreak: 0, dayStatuses: {}, graceDaysUsed: [] };
  }

  return calculateStreakGeneric(startDate, evalEndStr, (dStr) => {
    const log = logsMap.get(dStr);
    return isLockInDayCompleted(log, lockin);
  });
};
