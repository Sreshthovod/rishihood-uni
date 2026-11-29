import React, { useState } from 'react';
import { useSneha } from '../../context/SnehaContext';
import { SUPPORTED_LANGUAGES, TRANSLATIONS } from '../../data/regionalTranslations';
import { SupportedLanguage, FamilyMember } from '../../types/sneha';
import { User, Users, Heart, Music, Utensils, Sparkles, Save, CheckCircle2, Plus, Trash2 } from 'lucide-react';

export const ProfileSetup: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { profile, updateProfile, addMemory } = useSneha();
  const t = TRANSLATIONS[profile.primaryLanguage] || TRANSLATIONS.en;

  const [name, setName] = useState(profile.name);
  const [honorific, setHonorific] = useState(profile.honorific);
  const [age, setAge] = useState(profile.age);
  const [primaryLanguage, setPrimaryLanguage] = useState<SupportedLanguage>(profile.primaryLanguage);
  const [hometown, setHometown] = useState(profile.hometown);
  const [pastProfession, setPastProfession] = useState(profile.pastProfession);

  // New item inputs
  const [newInterest, setNewInterest] = useState('');
  const [newFood, setNewFood] = useState('');
  const [newMusic, setNewMusic] = useState('');
  const [newMemory, setNewMemory] = useState('');

  const [savedSuccess, setSavedSuccess] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({
      name,
      honorific,
      age: Number(age),
      primaryLanguage,
      hometown,
      pastProfession
    });

    setSavedSuccess(true);
    setTimeout(() => {
      setSavedSuccess(false);
      onClose();
    }, 1200);
  };

  const handleAddInterest = () => {
    if (newInterest.trim()) {
      updateProfile({ interests: [...profile.interests, newInterest.trim()] });
      addMemory({
        type: 'nostalgia',
        title: `Interest: ${newInterest.trim()}`,
        description: `Registered personal interest in ${newInterest.trim()}`,
        tags: ['interest'],
        confidenceScore: 1.0,
        extractedVia: 'profile'
      });
      setNewInterest('');
    }
  };

  const handleAddFood = () => {
    if (newFood.trim()) {
      updateProfile({ favoriteFood: [...profile.favoriteFood, newFood.trim()] });
      addMemory({
        type: 'food',
        title: newFood.trim(),
        description: `Favorite nostalgic food: ${newFood.trim()}`,
        tags: ['food', 'delicacy'],
        confidenceScore: 1.0,
        extractedVia: 'profile'
      });
      setNewFood('');
    }
  };

  return (
    <div className="sneha-modal-backdrop">
      <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-slate-300 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-100 text-[var(--primary-color)] flex items-center justify-center">
              <User className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-slate-900">{t.editProfileMemories || 'Module 1 • Patient Profile Setup'}</h2>
              <p className="text-xs sm:text-sm text-slate-600">
                Personalized details, language, routines & nostalgic memories feeding SNEHA's Memory Bank
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 font-bold text-2xl p-1"
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-6">
          {/* Section 1: Basic Identity */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Full Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full p-3 bg-slate-50 border border-slate-300 rounded-xl text-base font-semibold focus:ring-2 focus:ring-[var(--primary-color)]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Preferred Title / Honorific (e.g. Dada ji, Paati)
              </label>
              <input
                type="text"
                value={honorific}
                onChange={(e) => setHonorific(e.target.value)}
                className="w-full p-3 bg-slate-50 border border-slate-300 rounded-xl text-base font-semibold focus:ring-2 focus:ring-[var(--primary-color)]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Age
              </label>
              <input
                type="number"
                value={age}
                onChange={(e) => setAge(Number(e.target.value))}
                className="w-full p-3 bg-slate-50 border border-slate-300 rounded-xl text-base font-semibold focus:ring-2 focus:ring-[var(--primary-color)]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Primary Regional Language
              </label>
              <select
                value={primaryLanguage}
                onChange={(e) => setPrimaryLanguage(e.target.value as SupportedLanguage)}
                className="w-full p-3 bg-slate-50 border border-slate-300 rounded-xl text-base font-semibold focus:ring-2 focus:ring-[var(--primary-color)]"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.nativeName} ({l.name})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Hometown & Roots
              </label>
              <input
                type="text"
                value={hometown}
                onChange={(e) => setHometown(e.target.value)}
                className="w-full p-3 bg-slate-50 border border-slate-300 rounded-xl text-base font-semibold focus:ring-2 focus:ring-[var(--primary-color)]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Past Profession / Calling
              </label>
              <input
                type="text"
                value={pastProfession}
                onChange={(e) => setPastProfession(e.target.value)}
                className="w-full p-3 bg-slate-50 border border-slate-300 rounded-xl text-base font-semibold focus:ring-2 focus:ring-[var(--primary-color)]"
              />
            </div>
          </div>

          {/* Section 2: Favorite Foods */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <Utensils className="w-4 h-4 text-amber-600" />
              <span>Cherished Dishes & Drinks</span>
            </label>
            <div className="flex flex-wrap gap-2 mb-2">
              {profile.favoriteFood.map((food, i) => (
                <span key={i} className="px-3 py-1 bg-amber-50 text-amber-900 border border-amber-200 rounded-full text-xs sm:text-sm font-semibold">
                  🍲 {food}
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Add a favorite dish (e.g. Samosa, Filter Coffee)..."
                value={newFood}
                onChange={(e) => setNewFood(e.target.value)}
                className="flex-1 p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm"
              />
              <button
                type="button"
                onClick={handleAddFood}
                className="px-4 bg-[var(--primary-color)] text-white rounded-xl text-sm font-bold flex items-center gap-1"
              >
                <Plus className="w-4 h-4" /> Add
              </button>
            </div>
          </div>

          {/* Section 3: Family Members preview */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-blue-600" />
              <span>Registered Family in Memory Bank ({profile.familyMembers.length})</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {profile.familyMembers.map((fam) => (
                <div key={fam.id} className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center gap-3">
                  <img src={fam.photoUrl} alt={fam.name} className="w-12 h-12 rounded-full object-cover border" />
                  <div>
                    <div className="text-sm font-bold text-slate-900">{fam.name}</div>
                    <div className="text-xs text-slate-500">{fam.relation} • {fam.location}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {savedSuccess && (
            <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-xl text-sm font-bold flex items-center justify-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              Profile and Memory Bank updated successfully!
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="btn-elderly bg-slate-100 text-slate-700 flex-1 hover:bg-slate-200"
            >
              {t.cancel || 'Cancel'}
            </button>
            <button
              type="submit"
              className="btn-elderly btn-primary flex-1 shadow-md"
            >
              <Save className="w-5 h-5" />
              <span>{t.verify || 'Save Profile'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
