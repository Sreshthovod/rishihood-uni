import React, { useState } from 'react';
import { useSneha } from '../../context/SnehaContext';
import { MemoryType } from '../../types/sneha';
import { 
  Database, 
  Plus, 
  Trash2, 
  Tag, 
  User, 
  MapPin, 
  Utensils, 
  Music, 
  Clock, 
  Sparkles, 
  Brain,
  CheckCircle2
} from 'lucide-react';

export const MemoryBankManager: React.FC = () => {
  const { memories, addMemory, deleteMemory } = useSneha();

  const [filterType, setFilterType] = useState<MemoryType | 'all'>('all');
  const [showAddForm, setShowAddForm] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<MemoryType>('person');
  const [tagInput, setTagInput] = useState('');

  const filteredMemories = filterType === 'all' 
    ? memories 
    : memories.filter(m => m.type === filterType);

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const tags = tagInput.split(',').map(t => t.trim()).filter(Boolean);
    addMemory({
      type,
      title: title.trim(),
      description: description.trim(),
      tags: tags.length ? tags : [type],
      confidenceScore: 0.98,
      extractedVia: 'caregiver'
    });

    setTitle('');
    setDescription('');
    setTagInput('');
    setShowAddForm(false);
  };

  const getMemoryIcon = (t: MemoryType) => {
    switch (t) {
      case 'person': return <User className="w-5 h-5 text-blue-600" />;
      case 'place': return <MapPin className="w-5 h-5 text-rose-600" />;
      case 'food': return <Utensils className="w-5 h-5 text-amber-600" />;
      case 'music': return <Music className="w-5 h-5 text-purple-600" />;
      case 'routine': return <Clock className="w-5 h-5 text-teal-600" />;
      default: return <Sparkles className="w-5 h-5 text-slate-600" />;
    }
  };

  return (
    <div className="space-y-6">
      <div className="card-elderly bg-white">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 mb-6">
          <div>
            <div className="flex items-center gap-2">
              <Database className="w-7 h-7 text-[var(--primary-color)]" />
              <h2 className="text-2xl font-bold text-slate-900">
                Module 2 • Memory Bank Knowledge Store
              </h2>
            </div>
            <p className="text-sm text-slate-600 mt-1">
              Dynamic repository of personal nostalgia, relationships, and habits continuously updated via conversation and activities.
            </p>
          </div>

          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="btn-elderly btn-primary text-sm py-2.5 px-4 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Add Memory Entity</span>
          </button>
        </div>

        {/* Add Memory Form */}
        {showAddForm && (
          <form onSubmit={handleAddSubmit} className="p-5 bg-slate-50 border border-slate-300 rounded-2xl mb-6 space-y-4 animate-in fade-in">
            <h3 className="text-base font-bold text-slate-800">Add New Fact or Nostalgic Memory</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Entity Type</label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as MemoryType)}
                  className="w-full p-2.5 bg-white border border-slate-300 rounded-xl text-sm font-semibold"
                >
                  <option value="person">Person / Family</option>
                  <option value="place">Place / City / Monument</option>
                  <option value="food">Food / Recipe / Tea</option>
                  <option value="music">Music / Bhajan / Raga</option>
                  <option value="routine">Routine / Habit</option>
                  <option value="nostalgia">Life Milestone / Nostalgia</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Entity Name / Title</label>
                <input
                  type="text"
                  placeholder="e.g. Samosa from Chowk Market"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-300 rounded-xl text-sm"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Details / Context</label>
              <textarea
                rows={2}
                placeholder="Details of the memory, dates, emotions, or associated family members..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-300 rounded-xl text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Tags (comma separated)</label>
              <input
                type="text"
                placeholder="varanasi, evening, snacks"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-300 rounded-xl text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-4 py-2 bg-slate-200 text-slate-700 text-sm font-semibold rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-[var(--primary-color)] text-white text-sm font-bold rounded-xl"
              >
                Save to Memory Bank
              </button>
            </div>
          </form>
        )}

        {/* Filter Badges */}
        <div className="flex gap-2 overflow-x-auto pb-2 mb-4">
          {(['all', 'person', 'place', 'food', 'music', 'routine', 'nostalgia'] as const).map((filter) => (
            <button
              key={filter}
              onClick={() => setFilterType(filter)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition border ${
                filterType === filter
                  ? 'bg-[var(--primary-color)] text-white border-[var(--primary-color)]'
                  : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
              }`}
            >
              {filter === 'all' ? 'All Memories' : filter.toUpperCase()}
            </button>
          ))}
        </div>

        {/* Memories Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredMemories.map((mem) => (
            <div
              key={mem.id}
              className="p-4 rounded-2xl border border-slate-200 bg-white hover:border-[var(--primary-color)] shadow-xs transition flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center flex-shrink-0">
                      {getMemoryIcon(mem.type)}
                    </div>
                    <div>
                      <h4 className="text-base font-bold text-slate-900 leading-snug">{mem.title}</h4>
                      <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                        {mem.type} • Confidence: {Math.round(mem.confidenceScore * 100)}%
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={() => deleteMemory(mem.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition"
                    title="Delete memory"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                  {mem.description}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span className="bg-slate-100 px-2 py-0.5 rounded-md font-medium">
                  Source: {mem.extractedVia.replace('_', ' ')}
                </span>
                <span>Logged {mem.timestamp}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
