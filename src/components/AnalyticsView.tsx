import { useState } from 'react';
import type { Category, Task, DayLog } from '../utils/db';
import { calculateGeneralStreak, parseDate, addDays } from '../utils/streak';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Flame, TrendingUp, TrendingDown, Activity, Calendar, Award } from 'lucide-react';

interface AnalyticsViewProps {
  categories: Category[];
  tasks: Task[];
  logs: DayLog[];
  todayStr: string;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  categories,
  tasks,
  logs,
  todayStr
}) => {
  const [metricTab, setMetricTab] = useState<'minutes' | 'count'>('minutes');
  
  const activeTasks = tasks.filter(t => t.active);

  // 1. Streak Calculations
  const streakResult = calculateGeneralStreak(logs, activeTasks, todayStr);
  const longestStreak = streakResult.longestStreak;
  const dayStatuses = streakResult.dayStatuses;

  // 2. Average Daily Completion %
  const completedLogs = logs.filter(log => {
    return Object.values(log.completed).some(Boolean) || Object.values(log.progress).some(m => m > 0);
  });
  
  let averageCompletionPercent = 0;
  if (completedLogs.length > 0) {
    let totalCompletionScore = 0;
    completedLogs.forEach(log => {
      const activeTasksOnDay = tasks.filter(t => t.active && t.createdAt <= parseDate(log.date).getTime() + 86400000);
      if (activeTasksOnDay.length === 0) return;
      const completedCount = activeTasksOnDay.filter(t => log.completed[t.id] === true).length;
      totalCompletionScore += (completedCount / activeTasksOnDay.length);
    });
    averageCompletionPercent = Math.round((totalCompletionScore / completedLogs.length) * 100);
  }

  // 3. Total monthly summaries per task (hours for minutes, total counts for count type)
  const currentMonthPrefix = todayStr.substring(0, 7); // YYYY-MM
  const taskTotalsThisMonth: Record<string, number> = {};
  
  activeTasks.forEach(task => {
    taskTotalsThisMonth[task.id] = 0;
  });

  logs.forEach(log => {
    if (log.date.startsWith(currentMonthPrefix)) {
      Object.entries(log.progress).forEach(([taskId, val]) => {
        if (taskTotalsThisMonth[taskId] !== undefined) {
          taskTotalsThisMonth[taskId] += val;
        }
      });
    }
  });

  // 4. Week-over-Week comparative delta (summing up the active metric)
  const getProgressSumForRange = (startOffset: number, endOffset: number, type: 'minutes' | 'count') => {
    let sum = 0;
    const filterTasks = activeTasks.filter(t => t.type === type);
    for (let i = startOffset; i < endOffset; i++) {
      const dStr = addDays(todayStr, -i);
      const log = logs.find(l => l.date === dStr);
      if (log) {
        filterTasks.forEach(t => {
          sum += log.progress[t.id] || 0;
        });
      }
    }
    return sum;
  };

  const valThisWeek = getProgressSumForRange(0, 7, metricTab);
  const valLastWeek = getProgressSumForRange(7, 14, metricTab);

  const isUp = valThisWeek >= valLastWeek;
  const deltaVal = Math.abs(valThisWeek - valLastWeek);
  const deltaPct = valLastWeek > 0 ? Math.round((deltaVal / valLastWeek) * 100) : 100;
  const metricUnit = metricTab === 'minutes' ? 'm' : ' reps';

  // 5. GitHub Heatmap Grid Data Generation
  const heatmapDays: { date: string; percent: number; isGrace: boolean; isEmpty: boolean }[] = [];
  const heatmapStartDateStr = addDays(todayStr, -180);
  
  const startDayOfWeek = parseDate(heatmapStartDateStr).getDay();
  for (let i = 0; i < startDayOfWeek; i++) {
    heatmapDays.push({
      date: '',
      percent: 0,
      isGrace: false,
      isEmpty: true
    });
  }

  const logsMap = new Map(logs.map(l => [l.date, l]));
  for (let i = 0; i <= 180; i++) {
    const dStr = addDays(heatmapStartDateStr, i);
    const log = logsMap.get(dStr);
    const status = dayStatuses[dStr];
    
    const dayTimestamp = parseDate(dStr).getTime() + 86400000;
    const relevantTasks = activeTasks.filter(t => t.createdAt <= dayTimestamp);
    
    let percent = 0;
    if (log && relevantTasks.length > 0) {
      const completedCount = relevantTasks.filter(t => log.completed[t.id] === true).length;
      percent = Math.round((completedCount / relevantTasks.length) * 100);
    }

    heatmapDays.push({
      date: dStr,
      percent,
      isGrace: status === 'grace',
      isEmpty: false
    });
  }

  const getHeatmapColor = (percent: number, isEmpty: boolean) => {
    if (isEmpty || percent === 0) return '#12141C';
    if (percent <= 25) return '#003B46';
    if (percent <= 50) return '#07575B';
    if (percent <= 75) return '#66A5AD';
    return '#00E5FF';
  };

  // 6. Chart Data Formatter (Recharts)
  // Filter active tasks according to selected metricTab
  const chartTasks = activeTasks.filter(t => t.type === metricTab);

  // Current Week (Last 7 Days)
  const weeklyChartData = [];
  for (let i = 6; i >= 0; i--) {
    const dStr = addDays(todayStr, -i);
    const log = logsMap.get(dStr);
    const dateObj = parseDate(dStr);
    const dayName = dateObj.toLocaleDateString('en-US', { weekday: 'short' });

    const chartEntry: Record<string, any> = {
      name: dayName
    };

    chartTasks.forEach(task => {
      chartEntry[task.name] = log?.progress[task.id] || 0;
    });

    weeklyChartData.push(chartEntry);
  }

  // Last 4 Weeks
  const monthlyChartData = [];
  for (let w = 3; w >= 0; w--) {
    const chartEntry: Record<string, any> = {
      name: `Wk -${w}`
    };

    chartTasks.forEach(task => {
      chartEntry[task.name] = 0;
    });

    for (let d = 0; d < 7; d++) {
      const dayOffset = w * 7 + d;
      const dStr = addDays(todayStr, -dayOffset);
      const log = logsMap.get(dStr);
      if (log) {
        chartTasks.forEach(task => {
          chartEntry[task.name] += log.progress[task.id] || 0;
        });
      }
    }

    monthlyChartData.push(chartEntry);
  }

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div style={{ backgroundColor: '#090A0F', border: '1px solid var(--border-divider)', padding: '0.75rem', borderRadius: '4px' }}>
          <p className="text-mono" style={{ fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.4rem', color: 'var(--text-primary)' }}>{label}</p>
          {payload.map((p: any) => (
            <div key={p.name} style={{ display: 'flex', gap: '1rem', justifyContent: 'space-between', fontSize: '0.8rem', color: p.color }}>
              <span>{p.name}:</span>
              <span className="text-mono" style={{ fontWeight: 600 }}>{p.value}{metricTab === 'minutes' ? 'm' : ' reps'}</span>
            </div>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="page-content">
      
      {/* 1. Heatmap Calendar */}
      <div className="card-panel">
        <h3 className="card-title" style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Calendar size={18} className="text-accent" /> Heatmap Calendar
        </h3>
        
        <div className="heatmap-wrapper">
          <div className="heatmap-grid">
            {heatmapDays.map((day, idx) => (
              <div
                key={idx}
                className="heatmap-day"
                style={{
                  backgroundColor: getHeatmapColor(day.percent, day.isEmpty),
                  visibility: day.isEmpty ? 'hidden' : 'visible'
                }}
              >
                {day.isGrace && <div className="heatmap-grace-dot" />}
                
                {!day.isEmpty && (
                  <div className="heatmap-day-tooltip">
                    {day.date}: {day.percent}%
                    {day.isGrace && ' (Grace Day)'}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem', fontSize: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span className="text-muted">Grace Day:</span>
            <div style={{ width: '12px', height: '12px', backgroundColor: '#121420', border: '1px solid var(--border-divider)', position: 'relative', borderRadius: '1px' }}>
              <div className="heatmap-grace-dot" />
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
            <span className="text-muted">Less</span>
            <div style={{ width: '12px', height: '12px', backgroundColor: '#12141C', borderRadius: '1px' }} />
            <div style={{ width: '12px', height: '12px', backgroundColor: '#003B46', borderRadius: '1px' }} />
            <div style={{ width: '12px', height: '12px', backgroundColor: '#07575B', borderRadius: '1px' }} />
            <div style={{ width: '12px', height: '12px', backgroundColor: '#66A5AD', borderRadius: '1px' }} />
            <div style={{ width: '12px', height: '12px', backgroundColor: '#00E5FF', borderRadius: '1px' }} />
            <span className="text-muted">More</span>
          </div>
        </div>
      </div>

      {/* 2. Stats Grid */}
      <div className="grid-3" style={{ gap: '1.5rem' }}>
        <div className="card-panel" style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
          <div style={{ padding: '0.75rem', backgroundColor: 'var(--bg-page)', border: '1px solid var(--border-divider)', borderRadius: '4px' }}>
            <Flame size={24} className="text-grace" />
          </div>
          <div>
            <span className="text-muted" style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600 }}>
              Longest Streak
            </span>
            <div className="display-medium text-mono" style={{ fontSize: '1.8rem', marginTop: '0.1rem' }}>
              {longestStreak} <span style={{ fontSize: '0.85rem', fontWeight: 400, fontFamily: 'var(--font-body)' }} className="text-muted">days</span>
            </div>
          </div>
        </div>

        <div className="card-panel" style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
          <div style={{ padding: '0.75rem', backgroundColor: 'var(--bg-page)', border: '1px solid var(--border-divider)', borderRadius: '4px' }}>
            <Activity size={24} className="text-success" />
          </div>
          <div>
            <span className="text-muted" style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600 }}>
              Avg Daily Hit Rate
            </span>
            <div className="display-medium text-mono" style={{ fontSize: '1.8rem', marginTop: '0.1rem' }}>
              {averageCompletionPercent}%
            </div>
          </div>
        </div>

        <div className="card-panel" style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
          <div style={{ padding: '0.75rem', backgroundColor: 'var(--bg-page)', border: '1px solid var(--border-divider)', borderRadius: '4px' }}>
            {isUp ? <TrendingUp size={24} className="text-success" /> : <TrendingDown size={24} className="text-danger" />}
          </div>
          <div>
            <span className="text-muted" style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600 }}>
              {metricTab === 'minutes' ? 'Minutes Logged WoW' : 'Counts Logged WoW'}
            </span>
            <div className="display-medium text-mono" style={{ fontSize: '1.3rem', marginTop: '0.1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              {isUp ? '+' : '-'}{deltaVal}{metricUnit}
              <span className={`badge ${isUp ? 'badge-success' : 'badge-danger'}`} style={{ fontSize: '0.7rem' }}>
                {deltaPct}%
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Metric Selector Toggle (Cohesive Outline Buttons) */}
      <div style={{ display: 'flex', gap: '0.5rem', alignSelf: 'flex-start' }}>
        <button 
          className={`btn-secondary ${metricTab === 'minutes' ? 'active' : ''}`}
          onClick={() => setMetricTab('minutes')}
        >
          Time Log (Minutes)
        </button>
        <button 
          className={`btn-secondary ${metricTab === 'count' ? 'active' : ''}`}
          onClick={() => setMetricTab('count')}
        >
          Repetitions (Counts)
        </button>
      </div>

      {/* 3. Bar Charts */}
      <div className="grid-2">
        <div className="card-panel">
          <h3 className="card-title">Weekly performance ({metricTab})</h3>
          <div style={{ width: '100%', height: '280px', marginTop: '1rem' }}>
            {chartTasks.length === 0 ? (
              <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }} className="text-muted">
                No active tasks of this type to display
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid stroke="var(--border-divider)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" stroke="var(--text-secondary)" tickLine={false} style={{ fontSize: '11px', fontFamily: 'var(--font-mono)' }} />
                  <YAxis stroke="var(--text-secondary)" tickLine={false} style={{ fontSize: '11px', fontFamily: 'var(--font-mono)' }} />
                  <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255, 90, 31, 0.03)' }} />
                  {chartTasks.map(task => {
                    const catColor = categories.find(c => c.id === task.categoryId)?.color || 'var(--accent-primary)';
                    return <Bar key={task.id} dataKey={task.name} stackId="a" fill={catColor} radius={[0, 0, 0, 0]} />;
                  })}
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="card-panel">
          <h3 className="card-title">Monthly performance ({metricTab})</h3>
          <div style={{ width: '100%', height: '280px', marginTop: '1rem' }}>
            {chartTasks.length === 0 ? (
              <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }} className="text-muted">
                No active tasks of this type to display
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid stroke="var(--border-divider)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" stroke="var(--text-secondary)" tickLine={false} style={{ fontSize: '11px', fontFamily: 'var(--font-mono)' }} />
                  <YAxis stroke="var(--text-secondary)" tickLine={false} style={{ fontSize: '11px', fontFamily: 'var(--font-mono)' }} />
                  <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255, 90, 31, 0.03)' }} />
                  {chartTasks.map(task => {
                    const catColor = categories.find(c => c.id === task.categoryId)?.color || 'var(--accent-primary)';
                    return <Bar key={task.id} dataKey={task.name} stackId="a" fill={catColor} radius={[0, 0, 0, 0]} />;
                  })}
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* 4. Task Summaries This Month */}
      <div className="card-panel">
        <h3 className="card-title" style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Award size={18} className="text-grace" /> Task summaries logged this month
        </h3>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '1.5rem' }}>
          {activeTasks.length === 0 ? (
            <span className="text-muted">No active tasks.</span>
          ) : (
            activeTasks.map(task => {
              const cat = categories.find(c => c.id === task.categoryId);
              const totalVal = taskTotalsThisMonth[task.id] || 0;
              
              // Format representation based on type
              let displayVal = '';
              if (task.type === 'minutes') {
                const hrs = Math.round((totalVal / 60) * 10) / 10;
                displayVal = `${hrs} hours`;
              } else {
                displayVal = `${totalVal.toLocaleString()} reps`;
              }

              return (
                <div key={task.id} style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '0.75rem 1rem', border: '1px solid var(--border-divider)', borderRadius: '4px', backgroundColor: 'var(--bg-page)' }}>
                  <div style={{ width: '4px', height: '32px', borderRadius: '2px', backgroundColor: cat?.color || 'var(--text-secondary)' }} />
                  <div>
                    <span style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600 }}>{task.name}</span>
                    <span className="text-mono" style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                      {displayVal}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

    </div>
  );
};
