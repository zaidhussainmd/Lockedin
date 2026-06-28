import { calculateStreakGeneric, addDays } from './streak';

// Mock assertion helper
function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error('ASSERTION FAILED: ' + message);
  }
  console.log('✓ PASS:', message);
}

const runTests = () => {
  console.log('Starting streak calculation unit tests...');

  // TEST 1: Baseline Perfect Streak
  // Log 5 perfect days. Expected streak = 5
  {
    const today = '2026-06-28';
    const startDate = addDays(today, -4); // 5 days total: today -4, -3, -2, -1, 0
    const completions: Record<string, boolean> = {
      [addDays(today, -4)]: true,
      [addDays(today, -3)]: true,
      [addDays(today, -2)]: true,
      [addDays(today, -1)]: true,
      [today]: true,
    };

    const res = calculateStreakGeneric(startDate, today, (d) => completions[d] === true);
    assert(res.currentStreak === 5, 'Perfect streak should be 5 days');
    assert(res.longestStreak === 5, 'Perfect longest streak should be 5 days');
    assert(res.dayStatuses[today] === 'success', 'Today should be success');
  }

  // TEST 2: Single Grace Day
  // Day 1: Success
  // Day 2: Miss (should be grace)
  // Day 3: Success
  // Day 4: Success
  // Day 5: Success
  // Expected streak: 5 (including Day 2 as grace)
  {
    const today = '2026-06-05';
    const startDate = '2026-06-01'; // 5 days: June 1, 2, 3, 4, 5
    const completions: Record<string, boolean> = {
      '2026-06-01': true,
      '2026-06-02': false, // miss
      '2026-06-03': true,
      '2026-06-04': true,
      '2026-06-05': true,
    };

    const res = calculateStreakGeneric(startDate, today, (d) => completions[d] === true);
    assert(res.currentStreak === 5, 'Streak with 1 grace day should be 5');
    assert(res.dayStatuses['2026-06-02'] === 'grace', 'Day 2 should be grace');
    assert(res.graceDaysUsed.includes('2026-06-02'), 'Day 2 should be in graceDaysUsed list');
  }

  // TEST 3: Streak Broken (Two misses within 7 days)
  // Day 1: Success
  // Day 2: Miss (grace day)
  // Day 3: Success
  // Day 4: Success
  // Day 5: Miss (within 7 days of Day 2 -> breaks streak!)
  // Day 6: Success
  // Day 7: Success
  // Expected final streak: 2 (Days 6 and 7, since Day 5 broke the previous streak of 4)
  // Longest streak: 4 (Days 1 to 4)
  {
    const today = '2026-06-07';
    const startDate = '2026-06-01';
    const completions: Record<string, boolean> = {
      '2026-06-01': true,  // Success (Streak = 1)
      '2026-06-02': false, // Grace (Streak = 2)
      '2026-06-03': true,  // Success (Streak = 3)
      '2026-06-04': true,  // Success (Streak = 4)
      '2026-06-05': false, // Broken (resets to 0, Day 5 marked 'broken')
      '2026-06-06': true,  // Success (Streak = 1)
      '2026-06-07': true,  // Success (Streak = 2)
    };

    const res = calculateStreakGeneric(startDate, today, (d) => completions[d] === true);
    assert(res.currentStreak === 2, 'Current streak should be 2 after reset');
    assert(res.longestStreak === 4, 'Longest streak should be 4 (Days 1-4)');
    assert(res.dayStatuses['2026-06-02'] === 'grace', 'Day 2 is grace');
    assert(res.dayStatuses['2026-06-05'] === 'broken', 'Day 5 is broken');
  }

  // TEST 4: Double Grace Allowed (Two misses >= 7 days apart)
  // Day 1: Success
  // Day 2: Miss (grace day)
  // Day 3-8: Success
  // Day 9: Miss (Day 9 - Day 2 = 7. Distance is >= 7, so allowed as grace!)
  // Day 10: Success
  // Expected streak: 10
  {
    const today = '2026-06-10';
    const startDate = '2026-06-01';
    const completions: Record<string, boolean> = {
      '2026-06-01': true,  // Success
      '2026-06-02': false, // Grace 1
      '2026-06-03': true,
      '2026-06-04': true,
      '2026-06-05': true,
      '2026-06-06': true,
      '2026-06-07': true,
      '2026-06-08': true,
      '2026-06-09': false, // Grace 2 (since Day 2 is 7 days ago, window [3..9] has 0 grace days before this)
      '2026-06-10': true,  // Success
    };

    const res = calculateStreakGeneric(startDate, today, (d) => completions[d] === true);
    assert(res.currentStreak === 10, 'Streak should be 10 with two spread out grace days');
    assert(res.dayStatuses['2026-06-02'] === 'grace', 'Day 2 is grace');
    assert(res.dayStatuses['2026-06-09'] === 'grace', 'Day 9 is grace');
  }

  // TEST 5: Today In-Progress
  // Day 1: Success
  // Day 2: Success
  // Day 3 (Today): Miss / Not completed yet
  // Expected streak: 2 (does not reset yet, today is 'in-progress')
  {
    const today = '2026-06-03';
    const startDate = '2026-06-01';
    const completions: Record<string, boolean> = {
      '2026-06-01': true,
      '2026-06-02': true,
      '2026-06-03': false, // today not finished
    };

    const res = calculateStreakGeneric(startDate, today, (d) => completions[d] === true);
    assert(res.currentStreak === 2, 'Today in progress should not break yesterday\'s streak of 2');
    assert(res.dayStatuses['2026-06-03'] === 'in-progress', 'Today should be in-progress');
  }

  console.log('All tests passed successfully!');
};

runTests();
