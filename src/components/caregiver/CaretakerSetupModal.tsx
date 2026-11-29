import React, { useState } from 'react';
import { MediaImage } from '../common/MediaImage';
import { useSneha } from '../../context/SnehaContext';
import { FamilyMember, SupportedLanguage } from '../../types/sneha';
import { RegionalThemeId } from '../../types/regionalTheme';
import { REGIONAL_THEMES } from '../../data/regionalThemes';
import { REGIONAL_WALLPAPERS } from '../../data/regionalWallpapers';
import { SUPPORTED_LANGUAGES } from '../../data/regionalTranslations';
import { voiceService } from '../../services/voiceService';
import { 
  User, 
  Users, 
  Upload, 
  Plus, 
  Trash2, 
  Sparkles, 
  Heart, 
  Clock, 
  Camera, 
  CheckCircle2, 
  ArrowRight,
  Image as ImageIcon
} from 'lucide-react';

interface CaretakerSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CaretakerSetupModal: React.FC<CaretakerSetupModalProps> = ({
  isOpen,
  onClose
}) => {
  const { profile, updateProfile, setLanguage, setRegionalTheme, currentTheme } = useSneha();

  // Local form state initialized from current profile
  // Starts from the real profile; never pre-filled with demo people
  const [name, setName] = useState(profile.name);
  const [honorific, setHonorific] = useState(profile.honorific);
  const [age, setAge] = useState<number>(profile.age);
  const [gender, setGender] = useState(profile.gender);
  const [selectedLanguage, setSelectedLanguage] = useState<SupportedLanguage>(profile.primaryLanguage || 'as');
  const [selectedTheme, setSelectedTheme] = useState<RegionalThemeId>(currentTheme || 'assam');

  // Family members list for memory test
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>(profile.familyMembers ?? []);

  if (!isOpen) return null;

  // Handle uploading custom photo for a family member
  const handlePhotoUpload = (index: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const base64Url = event.target?.result as string;
        setFamilyMembers((prev) => {
          const updated = [...prev];
          updated[index] = { ...updated[index], photoUrl: base64Url };
          return updated;
        });
      };
      reader.readAsDataURL(file);
    }
  };

  // Add new family member
  const handleAddMember = () => {
    const newMember: FamilyMember = {
      id: `fam-${Date.now()}`,
      name: '',
      relation: 'Daughter',
      nickname: '',
      photoUrl: '',
      favoriteSharedMemory: ''
    };
    setFamilyMembers((prev) => [...prev, newMember]);
  };

  // Remove family member
  const handleRemoveMember = (index: number) => {
    setFamilyMembers((prev) => prev.filter((_, i) => i !== index));
  };

  // Update member field
  const handleMemberChange = (index: number, field: keyof FamilyMember, value: string) => {
    setFamilyMembers((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  // Submit and save profile
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // 1. Update profile in global context
    updateProfile({
      name,
      honorific,
      age: Number(age) || 0,
      gender,
      primaryLanguage: selectedLanguage,
      familyMembers
    });

    // 2. Update language and theme
    setLanguage(selectedLanguage);
    setRegionalTheme(selectedTheme, false);

    // 3. Mark setup completed in localStorage
    localStorage.setItem('sneha_caretaker_setup_done', 'true');

    // 4. Play comforting audio chime
    voiceService.initAudioContext();
    voiceService.playComfortChime('success');

    // 5. Native welcome announcement for the senior
    setTimeout(() => {
      let welcomeMsg = `নমস্কাৰ ${honorific}! মই স্নেহ।`;
      if (selectedLanguage === 'mni') welcomeMsg = `খুরুমজরি ${honorific}! ঐহাক স্নেহানি।`;
      else if (selectedLanguage === 'ne') welcomeMsg = `नमस्ते ${honorific}! म स्नेहा हुँ।`;
      else if (selectedLanguage === 'kha') welcomeMsg = `Khublei ${honorific}! Nga dei ka SNEHA.`;
      else if (selectedLanguage === 'lus') welcomeMsg = `Chibai ${honorific}! SNEHA ka ni e.`;
      else if (selectedLanguage === 'en') welcomeMsg = `Namaste ${honorific}! I am SNEHA, your companion.`;

      voiceService.speak(welcomeMsg, selectedLanguage, 0.95);
    }, 400);

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-300">
      <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border-2 border-amber-400 relative flex flex-col">
        
        {/* Header Banner */}
        <div className="bg-gradient-to-r from-amber-700 via-orange-600 to-amber-800 text-white px-6 py-5 rounded-t-3xl relative">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center border border-white/30 text-white shadow-inner">
              <Users className="w-7 h-7" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-white/20 text-xs font-black uppercase tracking-wider text-amber-100 mb-1">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Caregiver & Family Member Portal</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black tracking-tight">
                Personalized Senior Memory & Voice Setup
              </h2>
              <p className="text-xs sm:text-sm text-amber-100 font-medium">
                Please enter the elder's details and family photos. These are used directly in their voice-first memory exercises.
              </p>
            </div>
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-8 flex-1">
          
          {/* =========================================================================
              SECTION 1: AGED PERSON'S PROFILE DETAILS
             ========================================================================= */}
          <div className="bg-amber-50/60 rounded-2xl p-5 border border-amber-200/80">
            <div className="flex items-center gap-2 mb-4">
              <User className="w-5 h-5 text-amber-700" />
              <h3 className="text-lg font-black text-slate-900">
                1. Elderly Person's Identity & Cultural Heritage
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* Senior Name */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Elder's Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Bhaben Chandra Baruah"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-amber-500 focus:border-amber-500 font-bold text-slate-900 bg-white"
                />
              </div>

              {/* Calling Name / Honorific */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  How should SNEHA address them? *
                </label>
                <input
                  type="text"
                  required
                  value={honorific}
                  onChange={(e) => setHonorific(e.target.value)}
                  placeholder="e.g. দেউতা (Deuta) / Dada ji / Ka Pu"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-amber-500 focus:border-amber-500 font-bold text-slate-900 bg-white"
                />
                <span className="text-[11px] text-amber-800 font-semibold mt-1 block">
                  e.g. Deuta / Koka / Dada ji / Thatha / Ka Pu
                </span>
              </div>

              {/* Age */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Age (Years) *
                </label>
                <input
                  type="number"
                  required
                  min={50}
                  max={120}
                  value={age}
                  onChange={(e) => setAge(Number(e.target.value))}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-amber-500 focus:border-amber-500 font-bold text-slate-900 bg-white"
                />
              </div>

              {/* Gender */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Gender
                </label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-amber-500 font-bold text-slate-900 bg-white"
                >
                  <option value="Male">Male (পুৰুষ)</option>
                  <option value="Female">Female (মহিলা)</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              {/* Native Language (North East First) */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Native Language for Voice Speech *
                </label>
                <select
                  value={selectedLanguage}
                  onChange={(e) => setSelectedLanguage(e.target.value as SupportedLanguage)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-amber-500 font-bold text-slate-900 bg-white"
                >
                  {SUPPORTED_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.nativeName} ({l.name})
                    </option>
                  ))}
                </select>
              </div>

              {/* Regional Homeland Theme & Wallpaper */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Homeland Wallpaper Theme *
                </label>
                <select
                  value={selectedTheme}
                  onChange={(e) => setSelectedTheme(e.target.value as RegionalThemeId)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-amber-500 font-bold text-slate-900 bg-white"
                >
                  {Object.values(REGIONAL_THEMES).map((thm) => (
                    <option key={thm.id} value={thm.id}>
                      {thm.name} • {thm.stateLabel}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Wallpaper badge */}
            <div className="mt-3 flex items-center gap-2 text-xs font-bold text-amber-900 bg-amber-100/90 border border-amber-300 px-3 py-1.5 rounded-xl">
              <ImageIcon className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                Homeland wallpaper: <strong>{REGIONAL_WALLPAPERS[selectedTheme]?.place}</strong>
              </span>
            </div>
          </div>

          {/* =========================================================================
              SECTION 2: FAMILY MEMBERS & PHOTOS FOR MEMORY TEST (Key User Requirement)
             ========================================================================= */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Camera className="w-5 h-5 text-amber-700" />
                <h3 className="text-lg font-black text-slate-900">
                  2. Family Members & Photos for Memory Test
                </h3>
              </div>
              <button
                type="button"
                onClick={handleAddMember}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-black transition border border-amber-300"
              >
                <Plus className="w-4 h-4" />
                <span>Add Family Member</span>
              </button>
            </div>

            <p className="text-xs text-slate-600 mb-4">
              SNEHA will present these photos to the elder during voice exercises to test recall of beloved children, grandchildren, and spouses.
            </p>

            {/* Member Cards Grid */}
            <div className="space-y-4">
              {familyMembers.map((member, idx) => (
                <div 
                  key={member.id || idx}
                  className="p-4 rounded-2xl bg-slate-50 border border-slate-200/90 shadow-2xs flex flex-col md:flex-row items-start md:items-center gap-4 hover:border-amber-400 transition"
                >
                  {/* Photo Preview & Upload */}
                  <div className="relative group shrink-0">
                    <MediaImage
                      mediaId={member.photoMediaId}
                      url={member.photoUrl}
                      alt={member.name || 'Family member'}
                      name={member.name || '?'}
                      className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover border-3 border-amber-400 shadow-sm text-2xl"
                    />
                    
                    {/* File Upload overlay button */}
                    <label 
                      className="absolute inset-0 bg-black/50 rounded-2xl opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center text-white text-[10px] font-bold cursor-pointer transition p-1 text-center"
                      title="Upload custom photo"
                    >
                      <Upload className="w-4 h-4 mb-0.5 text-amber-300" />
                      <span>Change Photo</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handlePhotoUpload(idx, e)}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {/* Fields: Name, Relation, Memory */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1 w-full">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        Relation (Family Role) *
                      </label>
                      <select
                        value={member.relation}
                        onChange={(e) => handleMemberChange(idx, 'relation', e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold text-slate-800 text-sm bg-white"
                      >
                        <option value="Daughter">Daughter (জীয়াৰী)</option>
                        <option value="Son">Son (পুত্ৰ)</option>
                        <option value="Grandson">Grandson (নাতি)</option>
                        <option value="Granddaughter">Granddaughter (নাতিনী)</option>
                        <option value="Beloved Wife">Beloved Wife (পত্নী)</option>
                        <option value="Husband">Husband (স্বামী)</option>
                        <option value="Sister">Sister (ভগ্নী)</option>
                        <option value="Brother">Brother (ভাই)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={member.name}
                        onChange={(e) => handleMemberChange(idx, 'name', e.target.value)}
                        placeholder="e.g. Ananya Baruah"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold text-slate-800 text-sm bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        Nickname / Calling Name
                      </label>
                      <input
                        type="text"
                        value={member.nickname || ''}
                        onChange={(e) => handleMemberChange(idx, 'nickname', e.target.value)}
                        placeholder="e.g. Moni / Babu"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold text-slate-800 text-sm bg-white"
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        Cherished Shared Memory (Voice Hint for Senior)
                      </label>
                      <input
                        type="text"
                        value={member.favoriteSharedMemory || ''}
                        onChange={(e) => handleMemberChange(idx, 'favoriteSharedMemory', e.target.value)}
                        placeholder="e.g. Graduation ceremony in Tezpur, or walks at Brahmaputra ghat"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-800 text-xs bg-white"
                      />
                    </div>
                  </div>

                  {/* Remove Button */}
                  {familyMembers.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveMember(idx)}
                      className="p-2 rounded-xl hover:bg-red-50 text-slate-400 hover:text-red-600 transition self-center"
                      title="Remove Member"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* =========================================================================
              SUBMIT & LAUNCH BUTTON
             ========================================================================= */}
          <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
            <p className="text-xs text-slate-500 font-medium">
              💡 You can update these details or photos anytime from the Caregiver Portal.
            </p>

            <button
              type="submit"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-2xl bg-gradient-to-r from-amber-600 via-orange-600 to-red-600 hover:from-amber-700 hover:to-red-700 text-white font-black text-lg shadow-xl hover:shadow-2xl transition transform active:scale-95 border-2 border-white/50"
            >
              <span>Save & Launch Senior Experience</span>
              <ArrowRight className="w-6 h-6" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
