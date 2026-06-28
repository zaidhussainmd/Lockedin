import { useState, useEffect } from 'react';
import type { Category, Task, DayLog, LockInPeriod } from '../utils/db';
import { calculateLockInStreak, parseDate, diffDays, addDays } from '../utils/streak';
import { Shield, Clock, Flame, Percent, Trash2, Award, Zap, AlertCircle, Check } from 'lucide-react';

interface LockInViewProps {
  categories: Category[];
  tasks: Task[];
  lockins: LockInPeriod[];
  logs: DayLog[];
  onCreateLockIn: (lockin: LockInPeriod) => void;
  onDeleteLockIn: (id: string) => void;
  todayStr: string;
}

export const LockInView: React.FC<LockInViewProps> = ({
  categories,
  tasks,
  lockins,
  logs,
  onCreateLockIn,
  onDeleteLockIn,
  todayStr
}) => {
  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState(todayStr);
  const [endDate, setEndDate] = useState(addDays(todayStr, 7));
  const [selectedReqs, setSelectedReqs] = useState<Record<string, number>>({});
  const [now, setNow] = useState(new Date());

  // Keep countdowns ticking in real-time
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const activeLockIns: LockInPeriod[] = [];
  const pastLockIns: LockInPeriod[] = [];

  lockins.forEach(lockin => {
    if (todayStr.localeCompare(lockin.endDate) <= 0) {
      activeLockIns.push(lockin);
    } else {
      pastLockIns.push(lockin);
    }
  });

  const handleToggleTaskReq = (taskId: string) => {
    if (selectedReqs[taskId] !== undefined) {
      const copy = { ...selectedReqs };
      delete copy[taskId];
      setSelectedReqs(copy);
    } else {
      const task = tasks.find(t => t.id === taskId);
      setSelectedReqs({
        ...selectedReqs,
        [taskId]: task ? task.dailyTarget : 45
      });
    }
  };

  const handleReqTargetChange = (taskId: string, val: number) => {
    setSelectedReqs({
      ...selectedReqs,
      [taskId]: Math.max(0, val)
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    
    const requirements = Object.entries(selectedReqs).map(([taskId, minTarget]) => ({
      taskId,
      minTarget
    }));

    if (requirements.length === 0) {
      alert('Please select at least one required task for this lock-in.');
      return;
    }

    const newLockIn: LockInPeriod = {
      id: 'lockin-' + Date.now(),
      name,
      startDate,
      endDate,
      requirements,
      archived: false
    };

    onCreateLockIn(newLockIn);
    setName('');
    setSelectedReqs({});
  };

  const getCountdownString = (endDateStr: string) => {
    const end = parseDate(endDateStr);
    end.setHours(23, 59, 59, 999);
    const diffMs = end.getTime() - now.getTime();

    if (diffMs <= 0) return 'Ended';

    const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((diffMs % (1000 * 60)) / 1000);

    return `${days}d ${hours}h ${minutes}m ${seconds}s`;
  };

  const calculateLockInStats = (lockin: LockInPeriod) => {
    const { startDate, endDate, requirements } = lockin;
    const totalDays = diffDays(startDate, endDate) + 1;
    const logsMap = new Map(logs.map(l => [l.date, l]));

    let hitDays = 0;
    let graceDaysUsed = 0;
    let missedDays = 0;

    const taskHits: Record<string, number> = {};
    requirements.forEach(req => {
      taskHits[req.taskId] = 0;
    });

    const streakResult = calculateLockInStreak(lockin, logs, todayStr);
    const statuses = streakResult.dayStatuses;

    for (let i = 0; i < totalDays; i++) {
      const dStr = addDays(startDate, i);
      const log = logsMap.get(dStr);
      const status = statuses[dStr];

      const allMet = requirements.every(req => {
        const progressVal = log?.progress[req.taskId] || 0;
        return progressVal >= req.minTarget;
      });

      if (allMet) {
        hitDays++;
      } else if (status === 'grace') {
        graceDaysUsed++;
      } else if (status === 'broken' || !status || status === 'empty') {
        missedDays++;
      }

      requirements.forEach(req => {
        const progressVal = log?.progress[req.taskId] || 0;
        if (progressVal >= req.minTarget) {
          taskHits[req.taskId] = (taskHits[req.taskId] || 0) + 1;
        }
      });
    }

    let strongestTaskId = '';
    let strongestPct = -1;
    let weakestTaskId = '';
    let weakestPct = 101;

    requirements.forEach(req => {
      const hits = taskHits[req.taskId] || 0;
      const pct = totalDays > 0 ? Math.round((hits / totalDays) * 100) : 0;

      if (pct > strongestPct) {
        strongestPct = pct;
        strongestTaskId = req.taskId;
      }
      if (pct < weakestPct) {
        weakestPct = pct;
        weakestTaskId = req.taskId;
      }
    });

    const strongestTask = tasks.find(t => t.id === strongestTaskId)?.name || 'N/A';
    const weakestTask = tasks.find(t => t.id === weakestTaskId)?.name || 'N/A';

    return {
      totalDays,
      hitDays,
      graceDaysUsed,
      missedDays,
      strongestTask: `${strongestTask} (${strongestPct}%)`,
      weakestTask: `${weakestTask} (${weakestPct}%)`,
      finalStreak: streakResult.longestStreak
    };
  };

  return (
    <div className="grid-main-aside">
      
      {/* Active Lock-Ins Trackers */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2.5rem' }}>
        <div>
          <h2 className="display-medium" style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Shield className="text-accent" size={24} /> Active Lock-Ins
          </h2>

          {activeLockIns.length === 0 ? (
            <div className="card-panel" style={{ padding: '3rem', textAlign: 'center', border: '1px dashed var(--border-divider)' }}>
              <span className="text-muted">No active lock-in periods. Commit below to start one!</span>
            </div>
          ) : (
            activeLockIns.map(lockin => {
              const countdown = getCountdownString(lockin.endDate);
              const streakRes = calculateLockInStreak(lockin, logs, todayStr);
              
              const totalDays = diffDays(lockin.startDate, lockin.endDate) + 1;
              const elapsed = Math.max(0, Math.min(totalDays, diffDays(lockin.startDate, todayStr) + 1));
              
              const logsMap = new Map(logs.map(l => [l.date, l]));
              let completedSoFar = 0;
              for (let i = 0; i < elapsed; i++) {
                const dStr = addDays(lockin.startDate, i);
                const log = logsMap.get(dStr);
                const isHit = lockin.requirements.every(req => (log?.progress[req.taskId] || 0) >= req.minTarget);
                if (isHit) completedSoFar++;
              }
              
              const projected = elapsed > 0 ? Math.round((completedSoFar / elapsed) * totalDays) : totalDays;
              const onTrack = totalDays > 0 ? (projected / totalDays) >= 0.85 : true;

              return (
                <div key={lockin.id} className="card-panel" style={{ marginBottom: '1.5rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem' }}>
                    <div>
                      <h3 className="display-medium" style={{ fontSize: '1.35rem', marginBottom: '0.25rem' }}>{lockin.name}</h3>
                      <span className="text-mono text-muted" style={{ fontSize: '0.8rem' }}>
                        {lockin.startDate} to {lockin.endDate} ({totalDays} days)
                      </span>
                    </div>
                    <button className="btn-icon btn-icon-danger" onClick={() => onDeleteLockIn(lockin.id)} title="Delete Lock-In">
                      <Trash2 size={16} />
                    </button>
                  </div>

                  {/* Requirements List */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1.5rem' }}>
                    {lockin.requirements.map(req => {
                      const task = tasks.find(t => t.id === req.taskId);
                      const cat = categories.find(c => c.id === task?.categoryId);
                      const unit = task?.type === 'minutes' ? 'm' : 'x';
                      return (
                        <div key={req.taskId} className="badge badge-neutral" style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                          <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: cat?.color || 'var(--text-secondary)' }} />
                          {task?.name || 'Task'}: <span className="text-mono" style={{ color: 'var(--text-primary)' }}>{req.minTarget}{unit}</span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Stat Grid */}
                  <div className="grid-3" style={{ gap: '1rem', marginBottom: '1.5rem' }}>
                    {/* Countdown */}
                    <div className="card-panel" style={{ padding: '1rem', backgroundColor: 'var(--bg-page)', textAlign: 'center' }}>
                      <Clock size={16} className="text-muted" style={{ marginBottom: '0.5rem' }} />
                      <div className="text-mono" style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                        {countdown}
                      </div>
                      <span className="text-muted" style={{ fontSize: '0.65rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Remaining</span>
                    </div>

                    {/* Streak */}
                    <div className="card-panel" style={{ padding: '1rem', backgroundColor: 'var(--bg-page)', textAlign: 'center' }}>
                      <Flame size={16} className="text-accent" style={{ marginBottom: '0.5rem' }} />
                      <div className="display-medium text-accent" style={{ fontSize: '1.5rem', lineHeight: 1 }}>
                        {streakRes.currentStreak}
                      </div>
                      <span className="text-muted" style={{ fontSize: '0.65rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Lock-In Streak</span>
                    </div>

                    {/* Projection */}
                    <div className="card-panel" style={{ padding: '1rem', backgroundColor: 'var(--bg-page)', textAlign: 'center' }}>
                      <Percent size={16} className={onTrack ? 'text-success' : 'text-danger'} style={{ marginBottom: '0.5rem' }} />
                      <div className="text-mono" style={{ fontSize: '1rem', fontWeight: 700, color: onTrack ? 'var(--color-success)' : 'var(--color-danger)' }}>
                        {projected} / {totalDays}
                      </div>
                      <span className="text-muted" style={{ fontSize: '0.65rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Projected Hits</span>
                    </div>
                  </div>

                  {/* Pace Projection Banner */}
                  <div style={{ 
                    padding: '0.85rem 1rem', 
                    borderRadius: '4px', 
                    backgroundColor: onTrack ? 'rgba(61, 220, 132, 0.08)' : 'rgba(255, 59, 48, 0.08)',
                    border: `1px solid ${onTrack ? 'rgba(61, 220, 132, 0.2)' : 'rgba(255, 59, 48, 0.2)'}`,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.75rem',
                    fontSize: '0.85rem'
                  }}>
                    {onTrack ? (
                      <>
                        <Zap className="text-success" size={16} />
                        <span>At this pace, you will complete <strong>{projected}/{totalDays}</strong> days fully — <strong className="text-success">ON TRACK</strong></span>
                      </>
                    ) : (
                      <>
                        <AlertCircle className="text-danger" size={16} />
                        <span>Falling behind. Currently projected to complete <strong>{projected}/{totalDays}</strong> days — <strong className="text-danger">FALLING BEHIND</strong></span>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Past Lock-Ins List */}
        <div>
          <h2 className="display-medium" style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Award className="text-grace" size={24} /> Past Lock-Ins & Retrospectives
          </h2>

          {pastLockIns.length === 0 ? (
            <div className="card-panel" style={{ padding: '3rem', textAlign: 'center', border: '1px dashed var(--border-divider)' }}>
              <span className="text-muted">No completed lock-in retrospectives recorded yet.</span>
            </div>
          ) : (
            pastLockIns.map(lockin => {
              const stats = calculateLockInStats(lockin);

              return (
                <div key={lockin.id} className="card-panel" style={{ marginBottom: '1.5rem', borderLeft: '3px solid var(--color-grace)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
                    <div>
                      <h3 className="display-medium" style={{ fontSize: '1.25rem', marginBottom: '0.2,rem' }}>
                        {lockin.name} <span className="badge badge-grace" style={{ marginLeft: '0.5rem' }}>Retrospective</span>
                      </h3>
                      <span className="text-mono text-muted" style={{ fontSize: '0.8rem' }}>
                        {lockin.startDate} to {lockin.endDate} ({stats.totalDays} days)
                      </span>
                    </div>
                    <button className="btn-icon btn-icon-danger" onClick={() => onDeleteLockIn(lockin.id)} title="Delete Retrospective">
                      <Trash2 size={16} />
                    </button>
                  </div>

                  <div className="grid-2" style={{ gap: '1rem', marginTop: '1.25rem' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', borderBottom: '1px solid var(--border-divider)', paddingBottom: '0.4rem' }}>
                        <span className="text-muted">Days Fully Met:</span>
                        <span className="text-mono text-success" style={{ fontWeight: 600 }}>{stats.hitDays} / {stats.totalDays}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', borderBottom: '1px solid var(--border-divider)', paddingBottom: '0.4rem' }}>
                        <span className="text-muted">Grace Days Used:</span>
                        <span className="text-mono text-grace" style={{ fontWeight: 600 }}>{stats.graceDaysUsed}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', paddingBottom: '0.4rem' }}>
                        <span className="text-muted">Days Missed/Broken:</span>
                        <span className="text-mono text-danger" style={{ fontWeight: 600 }}>{stats.missedDays}</span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', borderBottom: '1px solid var(--border-divider)', paddingBottom: '0.4rem' }}>
                        <span className="text-muted">Strongest Task:</span>
                        <span className="text-mono text-success" style={{ fontWeight: 600 }}>{stats.strongestTask}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', borderBottom: '1px solid var(--border-divider)', paddingBottom: '0.4rem' }}>
                        <span className="text-muted">Weakest Task:</span>
                        <span className="text-mono text-danger" style={{ fontWeight: 600 }}>{stats.weakestTask}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', paddingBottom: '0.4rem' }}>
                        <span className="text-muted">Max Streak Achieved:</span>
                        <span className="text-mono text-accent" style={{ fontWeight: 700 }}>{stats.finalStreak} days</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Sidebar: Commit / Create Lock-In Form */}
      <div className="card-panel" style={{ height: 'fit-content' }}>
        <h3 className="card-title">Commit to Lock In</h3>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Lock-In Name</label>
            <input
              type="text"
              className="input-field"
              placeholder="e.g. Finals Prep, Summer Sprint"
              value={name}
              onChange={e => setName(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label>Start Date</label>
            <input
              type="date"
              className="input-field text-mono"
              value={startDate}
              onChange={e => setStartDate(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label>End Date</label>
            <input
              type="date"
              className="input-field text-mono"
              value={endDate}
              onChange={e => setEndDate(e.target.value)}
              required
            />
          </div>

          {/* Grouped Task Selection Checklist */}
          <div style={{ margin: '1.5rem 0' }}>
            <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Required Tasks & Targets
            </label>
            
            {tasks.filter(t => t.active).length === 0 ? (
              <span className="text-muted" style={{ fontSize: '0.85rem', display: 'block', marginTop: '0.5rem' }}>
                No active tasks. Create some in Settings first.
              </span>
            ) : (
              categories.filter(c => c.active).map(cat => {
                const catTasks = tasks.filter(t => t.active && t.categoryId === cat.id);
                if (catTasks.length === 0) return null;

                return (
                  <div key={cat.id} style={{ marginBottom: '1rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', margin: '0.75rem 0 0.35rem 0' }}>
                      <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: cat.color }} />
                      {cat.name}
                    </div>

                    {catTasks.map(task => {
                      const isSelected = selectedReqs[task.id] !== undefined;
                      const minVal = selectedReqs[task.id] || task.dailyTarget;
                      const unit = task.type === 'minutes' ? 'm' : 'x';

                      return (
                        <div key={task.id} style={{ display: 'flex', flexDirection: 'column', padding: '0.5rem 0', borderBottom: '1px solid var(--border-divider)' }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <span style={{ fontSize: '0.9rem', fontWeight: 500 }}>
                              {task.name}
                            </span>
                            <div 
                              className={`log-checkbox ${isSelected ? 'checked' : ''}`}
                              onClick={() => handleToggleTaskReq(task.id)}
                            >
                              {isSelected && <Check size={14} strokeWidth={3} />}
                            </div>
                          </div>

                          {isSelected && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.5rem', alignSelf: 'flex-end' }}>
                              <span className="text-muted" style={{ fontSize: '0.75rem' }}>Min target:</span>
                              <input
                                type="number"
                                className="input-field text-mono"
                                style={{ width: '70px', padding: '0.3rem', fontSize: '0.85rem' }}
                                value={minVal}
                                onChange={e => handleReqTargetChange(task.id, parseInt(e.target.value) || 0)}
                              />
                              <span className="text-muted text-mono" style={{ fontSize: '0.8rem' }}>{unit}</span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })
            )}
          </div>

          <button type="submit" className="btn-primary" style={{ width: '100%', marginTop: '1rem' }}>
            Initialize Lock-In
          </button>
        </form>
      </div>

    </div>
  );
};
