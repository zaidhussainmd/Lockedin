import { useState } from 'react';
import type { Category, Task, AppSettings } from '../utils/db';
import { Settings, Plus, ArrowUp, ArrowDown, Trash2, Download, Upload, RefreshCw, Layers } from 'lucide-react';

interface SettingsViewProps {
  categories: Category[];
  tasks: Task[];
  settings: AppSettings;
  onSaveSettings: (settings: AppSettings) => void;
  onAddCategory: (cat: Category) => void;
  onDeleteCategory: (id: string) => void;
  onUpdateCategoryOrder: (cats: Category[]) => void;
  onAddTask: (task: Task) => void;
  onDeleteTask: (id: string) => void;
  onExportData: () => void;
  onImportData: (file: File) => Promise<void>;
  onSeedDemo: () => Promise<void>;
}

const PALETTE = ['#00E5FF', '#3DDC84', '#2979FF', '#C77DFF', '#F2A93B', '#4ECDC4'];

export const SettingsView: React.FC<SettingsViewProps> = ({
  categories,
  tasks,
  settings,
  onSaveSettings,
  onAddCategory,
  onDeleteCategory,
  onUpdateCategoryOrder,
  onAddTask,
  onDeleteTask,
  onExportData,
  onImportData,
  onSeedDemo
}) => {
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState(PALETTE[0]);
  const [seeding, setSeeding] = useState(false);
  const [importing, setImporting] = useState(false);

  // Per-category task creation state (keyed by categoryId)
  const [taskName, setTaskName] = useState<Record<string, string>>({});
  const [taskType, setTaskType] = useState<Record<string, 'minutes' | 'count'>>({});
  const [taskTarget, setTaskTarget] = useState<Record<string, number>>({});

  const handleCreateCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;

    const newCat: Category = {
      id: 'cat-' + Date.now(),
      name: newCatName.trim(),
      color: newCatColor,
      order: categories.length,
      active: true,
      createdAt: Date.now()
    };

    onAddCategory(newCat);
    setNewCatName('');
    setNewCatColor(PALETTE[categories.length % PALETTE.length]);
  };

  const handleMoveCategory = (index: number, direction: 'up' | 'down') => {
    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === categories.length - 1) return;

    const nextIndex = direction === 'up' ? index - 1 : index + 1;
    const reordered = [...categories];
    
    const temp = reordered[index];
    reordered[index] = reordered[nextIndex];
    reordered[nextIndex] = temp;

    const updated = reordered.map((cat, idx) => ({
      ...cat,
      order: idx
    }));

    onUpdateCategoryOrder(updated);
  };

  const handleCreateTask = (categoryId: string) => {
    const name = taskName[categoryId] || '';
    if (!name.trim()) return;

    const type = taskType[categoryId] || 'minutes';
    const target = taskTarget[categoryId] || 45;

    const newTask: Task = {
      id: 'task-' + Date.now(),
      name: name.trim(),
      categoryId,
      type,
      dailyTarget: Math.max(0, target),
      active: true,
      createdAt: Date.now()
    };

    onAddTask(newTask);

    // Clear state for this category
    setTaskName({ ...taskName, [categoryId]: '' });
    setTaskTarget({ ...taskTarget, [categoryId]: 45 });
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImporting(true);
    try {
      await onImportData(file);
      alert('Data imported successfully. Reloading state...');
    } catch (err) {
      console.error(err);
      alert('Failed to import data. Please check if the file format is valid.');
    } finally {
      setImporting(false);
      e.target.value = '';
    }
  };

  const handleTriggerSeed = async () => {
    if (!window.confirm('This will wipe your current settings and log data to replace it with 6 months of demo data. Continue?')) {
      return;
    }
    setSeeding(true);
    try {
      await onSeedDemo();
      alert('Demo data seeded successfully!');
    } catch (err) {
      console.error(err);
      alert('Failed to seed demo data.');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="grid-main-aside">
      
      {/* Category & Task Manager */}
      <div className="card-panel">
        <h2 className="display-medium" style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Settings className="text-accent" size={24} /> Manage Categories
        </h2>

        {/* Categories List */}
        <div style={{ marginBottom: '2.5rem' }}>
          <h3 className="card-title">Current Categories</h3>
          
          {categories.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', border: '1px dashed var(--border-divider)', borderRadius: '4px' }}>
              <span className="text-muted">No custom categories created yet. Add one in the sidebar!</span>
            </div>
          ) : (
            categories.map((cat, idx) => {
              const catTasks = tasks.filter(t => t.categoryId === cat.id);

              return (
                <div 
                  key={cat.id} 
                  className="card-panel"
                  style={{ marginBottom: '1.5rem', borderLeft: `4px solid ${cat.color}`, padding: '1.25rem' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid var(--border-divider)', paddingBottom: '0.75rem' }}>
                    <span style={{ fontSize: '1.1rem', fontWeight: 700 }} className="text-primary">{cat.name}</span>
                    
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                      <button 
                        className="btn-icon" 
                        onClick={() => handleMoveCategory(idx, 'up')}
                        disabled={idx === 0}
                      >
                        <ArrowUp size={16} />
                      </button>
                      
                      <button 
                        className="btn-icon" 
                        onClick={() => handleMoveCategory(idx, 'down')}
                        disabled={idx === categories.length - 1}
                      >
                        <ArrowDown size={16} />
                      </button>
                      
                      <button 
                        className="btn-icon btn-icon-danger" 
                        onClick={() => onDeleteCategory(cat.id)}
                        title="Delete Category & Tasks"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>

                  {/* Task Manager list for this category */}
                  <div style={{ margin: '1rem 0' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '0.75rem' }}>
                      <Layers size={14} /> Tasks In Category
                    </span>

                    {catTasks.length === 0 ? (
                      <span className="text-muted" style={{ display: 'block', fontSize: '0.85rem', marginBottom: '1rem', fontStyle: 'italic' }}>
                        No tasks created in this category yet. Add one below.
                      </span>
                    ) : (
                      catTasks.map(task => (
                        <div key={task.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem 0.75rem', backgroundColor: 'var(--bg-page)', border: '1px solid var(--border-divider)', borderRadius: '4px', marginBottom: '0.5rem', fontSize: '0.9rem' }}>
                          <div>
                            <span style={{ fontWeight: 600 }}>{task.name}</span>
                            <span className="text-muted" style={{ marginLeft: '1rem', fontSize: '0.8rem' }}>
                              Target: {task.dailyTarget}{task.type === 'minutes' ? 'm' : ' reps'}
                            </span>
                          </div>
                          <button className="btn-icon btn-icon-danger" style={{ padding: '0.25rem' }} onClick={() => onDeleteTask(task.id)} title="Delete Task">
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))
                    )}

                    {/* Inline form to add task */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '1.25rem', padding: '0.75rem', border: '1px dashed var(--border-divider)', borderRadius: '4px' }}>
                      <input
                        type="text"
                        className="input-field"
                        placeholder="Task name (e.g. Solve Leetcode Easy)"
                        style={{ flex: '2 1 180px', padding: '0.5rem 0.75rem', fontSize: '0.85rem' }}
                        value={taskName[cat.id] || ''}
                        onChange={e => setTaskName({ ...taskName, [cat.id]: e.target.value })}
                      />

                      <select
                        className="select-field"
                        style={{ flex: '1 1 110px', padding: '0.5rem 0.75rem', fontSize: '0.85rem' }}
                        value={taskType[cat.id] || 'minutes'}
                        onChange={e => setTaskType({ ...taskType, [cat.id]: e.target.value as 'minutes' | 'count' })}
                      >
                        <option value="minutes">Minutes</option>
                        <option value="count">Count</option>
                      </select>

                      <input
                        type="number"
                        className="input-field text-mono"
                        placeholder="Target"
                        style={{ flex: '0.5 1 70px', padding: '0.5rem 0.75rem', fontSize: '0.85rem', textAlign: 'center' }}
                        value={taskTarget[cat.id] !== undefined ? taskTarget[cat.id] : 45}
                        onChange={e => setTaskTarget({ ...taskTarget, [cat.id]: parseInt(e.target.value) || 0 })}
                      />

                      <button
                        type="button"
                        className="btn-primary"
                        style={{ padding: '0.5rem 1rem', fontSize: '0.85rem' }}
                        onClick={() => handleCreateTask(cat.id)}
                      >
                        Add Task
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Preferences */}
        <div>
          <h3 className="card-title">Preferences</h3>
          
          <div className="form-group" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: '1rem', border: '1px solid var(--border-divider)', borderRadius: '4px', backgroundColor: 'var(--bg-page)' }}>
            <div>
              <span style={{ display: 'block', fontWeight: 600, fontSize: '0.95rem' }}>Loss-Framed Progress Display</span>
              <span className="text-muted" style={{ fontSize: '0.8rem' }}>Toggle between showing completion % (e.g. 80%) vs remaining streak risk (e.g. 20% left)</span>
            </div>
            
            <div 
              className={`log-checkbox ${settings.lossFraming ? 'checked' : ''}`}
              onClick={() => onSaveSettings({ ...settings, lossFraming: !settings.lossFraming })}
            >
              {settings.lossFraming && <span style={{ width: '12px', height: '12px', backgroundColor: '#fff', borderRadius: '2px' }} />}
            </div>
          </div>
        </div>
      </div>

      {/* Sidebar: Add Category & Backup Actions */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
        
        {/* Create Category Form */}
        <div className="card-panel">
          <h3 className="card-title">Create Category</h3>
          <form onSubmit={handleCreateCategory}>
            <div className="form-group">
              <label>Category Name</label>
              <input
                type="text"
                className="input-field"
                placeholder="e.g. Gym, Leetcode, Spiritual"
                value={newCatName}
                onChange={e => setNewCatName(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label>Accent Color</label>
              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.2rem' }}>
                {PALETTE.map(color => (
                  <button
                    key={color}
                    type="button"
                    style={{
                      width: '28px',
                      height: '28px',
                      borderRadius: '4px',
                      backgroundColor: color,
                      border: newCatColor === color ? '2px solid #FFFFFF' : '1px solid var(--border-divider)',
                      cursor: 'pointer',
                      transition: 'transform 0.1s ease'
                    }}
                    onClick={() => setNewCatColor(color)}
                  />
                ))}
              </div>
            </div>

            <button type="submit" className="btn-primary" style={{ width: '100%', marginTop: '1rem' }}>
              <Plus size={16} /> Add Category
            </button>
          </form>
        </div>

        {/* Database & Seed Actions */}
        <div className="card-panel">
          <h3 className="card-title">Data Backup</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <button className="btn-secondary" style={{ justifyContent: 'flex-start' }} onClick={onExportData}>
              <Download size={16} /> Export Backup (JSON)
            </button>

            <label className="btn-secondary" style={{ justifyContent: 'flex-start', cursor: 'pointer' }}>
              <Upload size={16} /> {importing ? 'Importing...' : 'Import Backup (JSON)'}
              <input 
                type="file" 
                accept=".json" 
                onChange={handleImport} 
                style={{ display: 'none' }}
                disabled={importing}
              />
            </label>

            <div style={{ borderTop: '1px solid var(--border-divider)', margin: '0.75rem 0' }} />

            <button 
              className="btn-danger" 
              style={{ justifyContent: 'flex-start' }} 
              onClick={handleTriggerSeed}
              disabled={seeding}
            >
              <RefreshCw size={16} className={seeding ? 'spin-anim' : ''} /> {seeding ? 'Seeding...' : 'Seed Demo Data'}
            </button>
          </div>
        </div>

      </div>

    </div>
  );
};
