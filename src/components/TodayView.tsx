import type { Category, Task, DayLog } from '../utils/db';
import { Check, Plus, Minus, ArrowLeft, ArrowRight } from 'lucide-react';

interface TodayViewProps {
  categories: Category[];
  tasks: Task[];
  log: DayLog;
  onUpdateLog: (updatedLog: DayLog) => void;
  lossFraming: boolean;
  onToggleLossFraming: () => void;
  streakCount: number;
  currentDateStr: string;
  onChangeDate: (days: number) => void;
  isTodaySelected: boolean;
}

export const TodayView: React.FC<TodayViewProps> = ({
  categories,
  tasks,
  log,
  onUpdateLog,
  lossFraming,
  onToggleLossFraming,
  streakCount,
  currentDateStr,
  onChangeDate,
  isTodaySelected
}) => {
  const activeCategories = categories.filter(c => c.active);
  const activeTasks = tasks.filter(t => t.active);

  // Calculate completion percentage based on tasks
  const totalTasks = activeTasks.length;
  const completedTasks = activeTasks.filter(task => log.completed[task.id] === true).length;
  const percentComplete = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
  const percentRemaining = 100 - percentComplete;

  const handleToggleCompleted = (taskId: string) => {
    const isCurrentlyCompleted = log.completed[taskId] === true;
    const task = tasks.find(t => t.id === taskId);
    const target = task ? task.dailyTarget : 0;

    const newCompleted = { ...log.completed, [taskId]: !isCurrentlyCompleted };
    const newProgress = { 
      ...log.progress, 
      [taskId]: !isCurrentlyCompleted ? Math.max(log.progress[taskId] || 0, target) : 0 
    };

    onUpdateLog({
      ...log,
      completed: newCompleted,
      progress: newProgress
    });
  };

  const handleAdjustProgress = (taskId: string, amount: number) => {
    const task = tasks.find(t => t.id === taskId);
    const target = task ? task.dailyTarget : 0;
    const currentProgress = log.progress[taskId] || 0;
    const nextProgress = Math.max(0, currentProgress + amount);

    onUpdateLog({
      ...log,
      progress: { ...log.progress, [taskId]: nextProgress },
      completed: { ...log.completed, [taskId]: nextProgress >= target && target > 0 }
    });
  };

  const handleSetProgress = (taskId: string, value: string) => {
    const task = tasks.find(t => t.id === taskId);
    const target = task ? task.dailyTarget : 0;
    const nextProgress = Math.max(0, parseInt(value) || 0);

    onUpdateLog({
      ...log,
      progress: { ...log.progress, [taskId]: nextProgress },
      completed: { ...log.completed, [taskId]: nextProgress >= target && target > 0 }
    });
  };

  const handleTextChange = (field: 'intent' | 'reflection', value: string) => {
    onUpdateLog({
      ...log,
      [field]: value
    });
  };

  // SVG Progress Ring calculations
  const radius = 60;
  const strokeWidth = 10;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (percentComplete / 100) * circumference;
  const is100Percent = percentComplete === 100;
  const strokeColor = is100Percent ? 'var(--color-success)' : 'var(--accent-primary)';

  // Check if there are any active tasks overall
  const hasActiveTasks = activeTasks.length > 0;

  return (
    <div className="grid-main-aside">
      {/* Main logging checklist */}
      <div className="card-panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
          <button className="btn-icon" onClick={() => onChangeDate(-1)}>
            <ArrowLeft size={18} />
          </button>
          
          <div style={{ textAlign: 'center' }}>
            <h2 className="display-medium" style={{ marginBottom: '0.2rem' }}>
              {isTodaySelected ? 'Today' : 'Logged Date'}
            </h2>
            <span className="text-mono text-muted" style={{ fontSize: '0.9rem' }}>
              {currentDateStr}
            </span>
          </div>

          <button className="btn-icon" onClick={() => onChangeDate(1)}>
            <ArrowRight size={18} />
          </button>
        </div>

        {/* Intent section */}
        <div className="form-group" style={{ marginBottom: '2rem' }}>
          <label>Daily Intent (What matters most today?)</label>
          <input
            type="text"
            className="input-field"
            placeholder="Write your focus for the day..."
            value={log.intent || ''}
            onChange={(e) => handleTextChange('intent', e.target.value)}
          />
        </div>

        {/* Grouped Tasks Checklist */}
        <div style={{ marginBottom: '2rem' }}>
          <h3 className="card-title">Tasks & Targets</h3>
          
          {!hasActiveTasks ? (
            <div style={{ padding: '2rem', textAlign: 'center', border: '1px dashed var(--border-divider)', borderRadius: '4px' }}>
              <span className="text-muted">No active tasks. Create some in Settings to get started!</span>
            </div>
          ) : (
            activeCategories.map((cat) => {
              const catTasks = activeTasks.filter(t => t.categoryId === cat.id);
              if (catTasks.length === 0) return null;

              return (
                <div key={cat.id} style={{ marginBottom: '1.5rem' }}>
                  <div className="category-group-header">
                    <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: cat.color }} />
                    {cat.name}
                  </div>

                  {catTasks.map((task) => {
                    const progressVal = log.progress[task.id] || 0;
                    const target = task.dailyTarget;
                    const isDone = log.completed[task.id] === true;
                    const step = task.type === 'minutes' ? 15 : 10;
                    const unit = task.type === 'minutes' ? 'm' : 'x';

                    return (
                      <div key={task.id} className="log-item">
                        <div className="log-item-left">
                          <div className="log-item-details">
                            <span className="log-item-name">{task.name}</span>
                            <span className="log-item-target">Target: {target}{unit}</span>
                          </div>
                        </div>

                        <div className="log-item-right">
                          <div className="log-time-inputs">
                            <button 
                              className="btn-icon" 
                              onClick={() => handleAdjustProgress(task.id, -step)}
                              disabled={progressVal <= 0}
                            >
                              <Minus size={14} />
                            </button>
                            
                            <input
                              type="text"
                              className="input-field text-mono"
                              style={{ width: '55px', textAlign: 'center', padding: '0.4rem' }}
                              value={progressVal}
                              onChange={(e) => handleSetProgress(task.id, e.target.value)}
                            />
                            
                            <span className="text-mono text-muted" style={{ fontSize: '0.85rem' }}>{unit}</span>
                            
                            <button className="btn-icon" onClick={() => handleAdjustProgress(task.id, step)}>
                              <Plus size={14} />
                            </button>
                          </div>

                          <div 
                            className={`log-checkbox ${isDone ? (is100Percent ? 'success' : 'checked') : ''}`}
                            onClick={() => handleToggleCompleted(task.id)}
                          >
                            {isDone && <Check size={16} strokeWidth={3} />}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>

        {/* Reflection section */}
        <div className="form-group">
          <label>Daily Reflection (End of day recap)</label>
          <textarea
            className="input-field"
            style={{ minHeight: '100px', resize: 'vertical' }}
            placeholder="Reflect on your performance, obstacles, or victories..."
            value={log.reflection || ''}
            onChange={(e) => handleTextChange('reflection', e.target.value)}
          />
        </div>
      </div>

      {/* Hero Streak and Progress display */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
        
        {/* Daily Completion Circular Progress Card */}
        <div className="card-panel" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
          <h3 className="card-title" style={{ alignSelf: 'stretch' }}>Daily Target</h3>
          
          <div 
            style={{ position: 'relative', width: '150px', height: '150px', margin: '1rem 0', cursor: 'pointer' }}
            onClick={onToggleLossFraming}
            title="Click to toggle progress view framing"
          >
            <svg width="150" height="150" viewBox="0 0 150 150">
              {/* Background Ring */}
              <circle
                cx="75"
                cy="75"
                r={radius}
                fill="transparent"
                stroke="var(--border-divider)"
                strokeWidth={strokeWidth}
              />
              {/* Progress Ring */}
              <circle
                cx="75"
                cy="75"
                r={radius}
                fill="transparent"
                stroke={strokeColor}
                strokeWidth={strokeWidth}
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="square"
                transform="rotate(-90 75 75)"
                style={{ transition: 'stroke-dashoffset 0.35s ease' }}
              />
            </svg>

            {/* Inner Ring Labels */}
            <div style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center'
            }}>
              <span className="text-mono" style={{ fontSize: '1.6rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                {lossFraming ? `${percentRemaining}%` : `${percentComplete}%`}
              </span>
              <span className="text-muted" style={{ fontSize: '0.65rem', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600 }}>
                {lossFraming ? 'Remaining' : 'Complete'}
              </span>
            </div>
          </div>

          <div className="text-muted" style={{ fontSize: '0.85rem', marginTop: '0.5rem' }}>
            {lossFraming ? (
              <span>
                <strong className="text-danger">{percentRemaining}% left</strong> before your streak breaks.
              </span>
            ) : (
              <span>
                You have finished <strong className="text-success">{percentComplete}%</strong> of today's targets.
              </span>
            )}
          </div>
        </div>

        {/* Current Streak Hero Card */}
        <div className="card-panel" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '180px' }}>
          <span className="text-muted" style={{ fontSize: '0.8rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
            Current Streak
          </span>
          <div className="display-hero text-accent" style={{ margin: '0.5rem 0' }}>
            {streakCount}
          </div>
          <span className="text-mono text-muted" style={{ fontSize: '0.85rem' }}>
            {streakCount === 1 ? 'day locked in' : 'days locked in'}
          </span>
        </div>

      </div>
    </div>
  );
};
