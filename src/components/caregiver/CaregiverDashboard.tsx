import React, { useState } from 'react';
import { useSneha } from '../../context/SnehaContext';
import { SUPPORTED_LANGUAGES } from '../../data/regionalTranslations';
import { SupportedLanguage, FamilyMember } from '../../types/sneha';
import { workflowService } from '../../services/workflowService';
import { PersonalMemory } from '../../types/workflow';
import { 
  User, 
  Users, 
  Image as ImageIcon, 
  Upload, 
  Plus, 
  Trash2, 
  Check, 
  Save, 
  Heart, 
  Phone, 
  Calendar, 
  Sparkles, 
  ShieldCheck,
  BrainCircuit,
  FileText,
  Activity,
  Award,
  Zap,
  CheckCircle2,
  Clock,
  MessageSquare,
  ArrowRight,
  Video,
  Music,
  AlignLeft,
  AlertCircle,
  Tag,
  Eye,
  Sliders,
  Pill,
  Bell,
  Palette,
  Volume2,
  Settings2,
  SunMedium,
  CheckSquare
} from 'lucide-react';
import { REGIONAL_THEMES } from '../../data/regionalThemes';
import { RegionalThemeId } from '../../types/regionalTheme';
import { engagementCollector } from '../../services/activityEngine/EngagementCollector';
import { computeMetrics, DEFAULT_PATIENT_TIME_ZONE } from '../../domain/metrics';
import { MemoryBankPanel } from './MemoryBankPanel';
import { DayByDayProgress } from './DayByDayProgress';
import { AnalyticsPanel } from './AnalyticsPanel';
import { MediaImage } from '../common/MediaImage';
import { CONSENT_STATEMENT_V1, MemoryValidationError, validateUpload } from '../../domain/memoryBank';

export type DashboardSection =
  | 'caregiver_profile'
  | 'patient_details'
  | 'routine_schedule'
  | 'medication_safety'
  | 'tell_sneha'
  | 'memory_bank'
  | 'family_members'
  | 'cognitive_summary'
  | 'overview';

export const CaregiverDashboard: React.FC<{ initialSection?: DashboardSection }> = ({ initialSection }) => {
  const { 
    profile, 
    updateProfile, 
    caregiverProfile,
    updateCaregiverProfile,
    setLanguage, 
    setMode, 
    currentTheme,
    setRegionalTheme,
    addRoutineItem,
    updateRoutineItem,
    deleteRoutineItem,
    independentReminders,
    addIndependentReminder,
    deleteIndependentReminder,
    toggleReminderStatus,
    metricsHistory, 
    activityLog,
    activityDifficulty,
    adaptations,
    // 3-Day Workflow integration
    demoDay,
    setDemoDay,
    advanceDemoDay,
    personalMemories,
    addPersonalMemory,
    deletePersonalMemory,
    sessionContext,
    caregiverObservations,
    addCaregiverObservation,
    caregiverRequests,
    resolveCaregiverRequest,
    activityResults,
    memoryBank,
    storeFamilyPhoto,
    deleteStoredPhoto
  } = useSneha();

  const liveMemoryCount = memoryBank.filter(m => m.patient_id === profile.id && !m.deleted_at).length;

  const activitySummary = computeMetrics(activityLog, { patientId: profile.id, timeZone: profile.timeZone ?? DEFAULT_PATIENT_TIME_ZONE });

  // Active sub-tab inside Caregiver Portal
  const [activeSection, setActiveSection] = useState<DashboardSection>(initialSection ?? 'caregiver_profile');

  // Caregiver Profile form state
  const [cgName, setCgName] = useState(caregiverProfile.name);
  const [cgRelation, setCgRelation] = useState(caregiverProfile.relation);
  const [cgPhone, setCgPhone] = useState(caregiverProfile.phoneNumber);
  const [cgEmergency, setCgEmergency] = useState(caregiverProfile.emergencyContact);
  const [cgEmail, setCgEmail] = useState(caregiverProfile.email || '');
  const [cgAlerts, setCgAlerts] = useState(caregiverProfile.receiveEmergencyAlerts);
  const [cgDailyReports, setCgDailyReports] = useState(caregiverProfile.receiveDailyReports);
  const [cgContactMethod, setCgContactMethod] = useState(caregiverProfile.preferredContactMethod);
  const [cgNotes, setCgNotes] = useState(caregiverProfile.notesForSneha || '');

  // Local state for Patient Details (Caregiver configures all things for patient)
  const [name, setName] = useState(profile.name);
  const [honorific, setHonorific] = useState(profile.honorific || '');
  const [age, setAge] = useState<number>(profile.age);
  const [gender, setGender] = useState(profile.gender || 'Male');
  const [hometown, setHometown] = useState(profile.hometown || '');
  const [primaryLanguage, setPrimaryLang] = useState<SupportedLanguage>(profile.primaryLanguage);
  const [selectedTheme, setSelectedTheme] = useState<RegionalThemeId>(currentTheme);
  const [voiceSpeed, setVoiceSpeed] = useState<number>(profile.voiceSpeed || 0.95);
  const [fontSize, setFontSize] = useState<'normal' | 'large' | 'extra-large'>(profile.fontSizePreference || 'large');
  const [highContrast, setHighContrast] = useState<boolean>(profile.highContrastMode || false);
  const [interestsText, setInterestsText] = useState((profile.interests || ['Tea Gardens', 'Bihu Dance', 'Old Assamese Songs']).join(', '));
  const [foodText, setFoodText] = useState((profile.favoriteFood || ['Assam Tea', 'Pitha', 'Masor Tenga']).join(', '));
  const [festivalsText, setFestivalsText] = useState((profile.favoriteFestivals || ['Rongali Bihu', 'Magh Bihu']).join(', '));
  const [saveSuccessNotice, setSaveSuccessNotice] = useState(false);

  // Routine Form State
  const [showAddRoutineModal, setShowAddRoutineModal] = useState(false);
  const [routineTime, setRoutineTime] = useState('09:00 AM');
  const [routineActivity, setRoutineActivity] = useState('');
  const [routineCategory, setRoutineCategory] = useState<'wake' | 'tea' | 'prayer' | 'walk' | 'meal' | 'rest' | 'evening' | 'sleep'>('tea');
  const [routinePrompt, setRoutinePrompt] = useState('');

  // Medication / Independent Reminder Form State
  const [showAddReminderModal, setShowAddReminderModal] = useState(false);
  const [reminderTitle, setReminderTitle] = useState('');
  const [reminderCategory, setReminderCategory] = useState<'medication' | 'hydration' | 'doctor' | 'vitals'>('medication');
  const [reminderTime, setReminderTime] = useState('09:00 AM');
  const [reminderDetails, setReminderDetails] = useState('');

  // Local state for Family Photo
  const [familyPhotoUrl, setFamilyPhotoUrl] = useState(
    profile.familyPhotoUrl || ''
  );

  // Local state for adding a new Family Member
  const [showAddMemberModal, setShowAddMemberModal] = useState(false);
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberRelation, setNewMemberRelation] = useState('Daughter');
  const [newMemberPhone, setNewMemberPhone] = useState('');
  const [newMemberMemory, setNewMemberMemory] = useState('');
  const [newMemberPhoto, setNewMemberPhoto] = useState<string>(''); // preview URL of the chosen file
  const [newMemberPhotoFile, setNewMemberPhotoFile] = useState<File | null>(null);
  const [newMemberPhotoConsent, setNewMemberPhotoConsent] = useState(false);
  const [newMemberError, setNewMemberError] = useState<string | null>(null);

  // Local state for "Tell SNEHA" (Caregiver Feedback)
  const [obsNote, setObsNote] = useState('');
  const [obsCategory, setObsCategory] = useState<'fatigue' | 'routine' | 'mood' | 'medication' | 'sleep' | 'environment' | 'general' | 'discomfort_illness' | 'event'>('fatigue');
  // '' = not sure; otherwise 0 / 1 / 2 (see CaregiverObservation.effect)
  const [obsEffect, setObsEffect] = useState<'' | '0' | '1' | '2'>('');

  // Local state for Memory Bank creation
  const [showAddMemoryModal, setShowAddMemoryModal] = useState(false);
  const [memoryType, setMemoryType] = useState<'photo' | 'video' | 'audio' | 'text'>('photo');
  const [memoryTitle, setMemoryTitle] = useState('');
  const [memoryCategory, setMemoryCategory] = useState('Favourite Place');
  const [memoryDescription, setMemoryDescription] = useState('');
  const [memoryUrl, setMemoryUrl] = useState('');
  const [memoryPersonName, setMemoryPersonName] = useState('');
  const [memoryRelationship, setMemoryRelationship] = useState('');
  const [memoryTags, setMemoryTags] = useState('tea, garden, Assam');

  // Filter for memory bank
  const [memoryFilter, setMemoryFilter] = useState<'all' | 'photo' | 'video' | 'audio' | 'text'>('all');

  // Dynamic recommendation telemetry from workflow engine
  const recommendation = workflowService.getRecommendation(personalMemories);
  const weights = workflowService.getPersonalizationWeights();

  // Save Caregiver Profile
  const handleSaveCaregiverProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateCaregiverProfile({
      name: cgName,
      relation: cgRelation,
      phoneNumber: cgPhone,
      emergencyContact: cgEmergency,
      email: cgEmail,
      receiveEmergencyAlerts: cgAlerts,
      receiveDailyReports: cgDailyReports,
      preferredContactMethod: cgContactMethod,
      notesForSneha: cgNotes
    });
    setSaveSuccessNotice(true);
    setTimeout(() => setSaveSuccessNotice(false), 3000);
  };

  // Save Patient Profile (Caregiver configures all things for the patient)
  const handleSavePatientDetails = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({
      name,
      honorific,
      age: Number(age),
      gender,
      hometown,
      primaryLanguage,
      voiceSpeed: Number(voiceSpeed),
      fontSizePreference: fontSize,
      highContrastMode: highContrast,
      interests: interestsText.split(',').map(s => s.trim()).filter(Boolean),
      favoriteFood: foodText.split(',').map(s => s.trim()).filter(Boolean),
      favoriteFestivals: festivalsText.split(',').map(s => s.trim()).filter(Boolean)
    });
    if (primaryLanguage !== profile.primaryLanguage) {
      setLanguage(primaryLanguage);
    }
    if (selectedTheme !== currentTheme) {
      setRegionalTheme(selectedTheme, false);
    }
    setSaveSuccessNotice(true);
    setTimeout(() => setSaveSuccessNotice(false), 3000);
  };

  // Add Routine Item
  const handleAddRoutine = (e: React.FormEvent) => {
    e.preventDefault();
    if (!routineActivity.trim()) return;
    addRoutineItem({
      time: routineTime,
      activity: routineActivity.trim(),
      category: routineCategory,
      contextualPrompt: routinePrompt.trim() || `${honorific || name}, it is ${routineTime}! Time for ${routineActivity}.`
    });
    setRoutineActivity('');
    setRoutinePrompt('');
    setShowAddRoutineModal(false);
    setSaveSuccessNotice(true);
    setTimeout(() => setSaveSuccessNotice(false), 3000);
  };

  // Add Medication / Independent Reminder
  const handleAddReminder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reminderTitle.trim()) return;
    addIndependentReminder({
      title: reminderTitle.trim(),
      category: reminderCategory,
      scheduledTime: reminderTime,
      details: reminderDetails.trim() || 'Take with fresh water as prescribed.'
    });
    setReminderTitle('');
    setReminderDetails('');
    setShowAddReminderModal(false);
    setSaveSuccessNotice(true);
    setTimeout(() => setSaveSuccessNotice(false), 3000);
  };

  // Add Caregiver Observation ("Tell SNEHA")
  const handleAddObservation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!obsNote.trim()) return;

    addCaregiverObservation({
      patient_id: profile.id,
      caregiver_id: 'cg-01',
      category: obsCategory,
      note: obsNote.trim(),
      verified_by_caregiver: true,
      effect: obsEffect === '' ? null : (Number(obsEffect) as 0 | 1 | 2)
    });

    setObsNote('');
    setObsEffect('');
    setSaveSuccessNotice(true);
    setTimeout(() => setSaveSuccessNotice(false), 3000);
  };

  // Quick observation chips
  const handleQuickChip = (text: string, cat: typeof obsCategory) => {
    setObsNote(text);
    setObsCategory(cat);
  };



  // Handle Family Member Photo Upload
  const handleMemberPhotoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setNewMemberError(null);
    if (newMemberPhoto) URL.revokeObjectURL(newMemberPhoto);
    if (!file) { setNewMemberPhotoFile(null); setNewMemberPhoto(''); return; }
    const problem = validateUpload(file);
    if (problem) { setNewMemberError(problem); setNewMemberPhotoFile(null); setNewMemberPhoto(''); return; }
    setNewMemberPhotoFile(file);
    setNewMemberPhoto(URL.createObjectURL(file));
  };

  // Add Family Member
  const handleAddFamilyMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemberName.trim()) return;
    setNewMemberError(null);

    let photoMediaId: string | undefined;
    if (newMemberPhotoFile) {
      try {
        photoMediaId = await storeFamilyPhoto({ file: newMemberPhotoFile, consentConfirmed: newMemberPhotoConsent });
      } catch (err) {
        setNewMemberError(err instanceof MemoryValidationError ? err.message : 'The photo could not be saved on this device.');
        return;
      }
    }

    const newMember: FamilyMember = {
      id: `fam-${Date.now()}`,
      name: newMemberName.trim(),
      relation: newMemberRelation,
      photoUrl: '',
      photoMediaId,
      phoneNumber: newMemberPhone.trim(),
      favoriteSharedMemory: newMemberMemory.trim()
    };

    const updated = [...(profile.familyMembers || []), newMember];
    updateProfile({ familyMembers: updated });

    setNewMemberName('');
    setNewMemberPhone('');
    setNewMemberMemory('');
    if (newMemberPhoto) URL.revokeObjectURL(newMemberPhoto);
    setNewMemberPhoto('');
    setNewMemberPhotoFile(null);
    setNewMemberPhotoConsent(false);
    setShowAddMemberModal(false);
    setSaveSuccessNotice(true);
    setTimeout(() => setSaveSuccessNotice(false), 3000);
  };

  // Delete Family Member
  const handleDeleteFamilyMember = (id: string) => {
    const removed = (profile.familyMembers || []).find(m => m.id === id);
    const updated = (profile.familyMembers || []).filter(m => m.id !== id);
    updateProfile({ familyMembers: updated });
    if (removed?.photoMediaId) deleteStoredPhoto(removed.photoMediaId); // no orphaned copies of the photo
  };

  const filteredMemories = memoryFilter === 'all' 
    ? personalMemories 
    : personalMemories.filter(m => m.media_type === memoryFilter);

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 space-y-6 animate-in fade-in">
      
      {/* ──────────────────────────────────────────
          SIH INTERACTIVE 3-DAY JOURNEY DEMO BAR
         ────────────────────────────────────────── */}
      <div className="on-theme bg-gradient-to-r from-[var(--primary-color)] via-[var(--primary-soft)] to-[var(--primary-hover)] text-white p-5 sm:p-6 rounded-3xl shadow-xl border border-white/20">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="px-3 py-1 rounded-full bg-amber-400 text-amber-950 text-xs font-black tracking-wider uppercase shadow-sm">
                SIH Demonstration Mode
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-white text-xs font-bold">
                Connected 3-Day Patient Journey
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white mt-1.5 tracking-tight">
              SNEHA Functional Demonstration Control
            </h1>
            <p className="text-xs sm:text-sm text-cyan-100 mt-1 max-w-2xl leading-relaxed">
              Demonstrating the 3 Pillars: <strong>Continuous Personalization</strong>, <strong>Real-Life Context</strong>, and <strong>Multi-Signal Caregiver Verification</strong> without resetting patient memory across days.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            {/* Day Selector Buttons */}
            <div className="grid grid-cols-3 bg-black/30 p-1.5 rounded-2xl border border-white/20">
              {[
                { day: 1 as const, title: 'Day 1', sub: 'Baseline' },
                { day: 2 as const, title: 'Day 2', sub: 'Adaptation' },
                { day: 3 as const, title: 'Day 3', sub: 'Longitudinal' }
              ].map(d => (
                <button
                  key={d.day}
                  onClick={() => {
                    setDemoDay(d.day);
                    setSaveSuccessNotice(true);
                    setTimeout(() => setSaveSuccessNotice(false), 2000);
                  }}
                  className={`px-3 py-2 rounded-xl text-xs font-black transition flex flex-col items-center ${
                    demoDay === d.day
                      ? 'bg-white text-[var(--primary-color)] shadow-lg scale-105'
                      : 'text-white/80 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <span className="font-extrabold">{d.title}</span>
                  <span className="text-[10px] opacity-80">{d.sub}</span>
                </button>
              ))}
            </div>

            {/* Advance Demo Day Button */}
            <button
              onClick={() => {
                const next = advanceDemoDay();
                setSaveSuccessNotice(true);
                setTimeout(() => setSaveSuccessNotice(false), 2500);
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-amber-950 font-black text-xs sm:text-sm shadow-lg shadow-amber-500/30 transition active:scale-95"
            >
              <span>Advance Demo Day</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* State Banner: Showing that data cascades forward */}
        <div className="mt-4 pt-4 border-t border-white/15 flex flex-wrap items-center justify-between gap-3 text-xs text-white/90">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="font-bold flex items-center gap-1.5 text-amber-300">
              <Sparkles className="w-3.5 h-3.5" />
              Active Timeline: Day {demoDay} of 3
            </span>
            <span className="text-white/60">•</span>
            <span>Recorded Activities: <strong>{activityResults.length}</strong></span>
            <span className="text-white/60">•</span>
            <span>Caregiver Notes: <strong>{caregiverObservations.length}</strong></span>
            <span className="text-white/60">•</span>
            <span>Memory Bank: <strong>{liveMemoryCount} memories</strong></span>
          </div>

          <button
            onClick={() => setMode('doctor')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-white font-bold text-xs transition"
          >
            <FileText className="w-3.5 h-3.5 text-amber-300" />
            <span>Open Doctor Longitudinal Report</span>
          </button>
        </div>
      </div>

      {/* Success toast notification */}
      {saveSuccessNotice && (
        <div className="p-3.5 rounded-2xl bg-emerald-500 text-white text-xs sm:text-sm font-bold flex items-center gap-2 shadow-lg animate-in fade-in">
          <Check className="w-4 h-4 text-white" />
          <span>Timeline and configuration synchronized with SNEHA cognitive workflow!</span>
        </div>
      )}

      {/* ──────────────────────────────────────────
          MAIN CAREGIVER NAVIGATION TABS
         ────────────────────────────────────────── */}
      <div className="bg-white/90 backdrop-blur-xl border border-slate-200 rounded-3xl p-3 shadow-md">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          
          <button
            onClick={() => setActiveSection('caregiver_profile')}
            className={`py-3 px-3 rounded-2xl font-black text-xs flex items-center justify-center gap-1.5 transition ${
              activeSection === 'caregiver_profile'
                ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md ring-2 ring-emerald-300'
                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200'
            }`}
          >
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <span>Caregiver Profile</span>
          </button>

          <button
            onClick={() => setActiveSection('patient_details')}
            className={`py-3 px-3 rounded-2xl font-black text-xs flex items-center justify-center gap-1.5 transition ${
              activeSection === 'patient_details'
                ? 'bg-[var(--primary-color)] text-white shadow-md'
                : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200'
            }`}
          >
            <User className="w-4 h-4 text-amber-600" />
            <span>Patient Setup (Sets All)</span>
          </button>

          <button
            onClick={() => setActiveSection('routine_schedule')}
            className={`py-3 px-3 rounded-2xl font-black text-xs flex items-center justify-center gap-1.5 transition ${
              activeSection === 'routine_schedule'
                ? 'bg-[var(--primary-color)] text-white shadow-md'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
            }`}
          >
            <Clock className="w-4 h-4 text-indigo-500" />
            <span>Daily Routine ({profile.routine?.length || 0})</span>
          </button>

          <button
            onClick={() => setActiveSection('medication_safety')}
            className={`py-3 px-3 rounded-2xl font-black text-xs flex items-center justify-center gap-1.5 transition ${
              activeSection === 'medication_safety'
                ? 'bg-[var(--primary-color)] text-white shadow-md'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
            }`}
          >
            <Pill className="w-4 h-4 text-rose-500" />
            <span>Medications &amp; Care ({independentReminders?.length || 0})</span>
          </button>

          <button
            onClick={() => setActiveSection('family_members')}
            className={`py-3 px-3 rounded-2xl font-black text-xs flex items-center justify-center gap-1.5 transition ${
              activeSection === 'family_members'
                ? 'bg-[var(--primary-color)] text-white shadow-md'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
            }`}
          >
            <Users className="w-4 h-4 text-blue-500" />
            <span>Family Directory ({profile.familyMembers?.length || 0})</span>
          </button>

          <button
            onClick={() => setActiveSection('memory_bank')}
            className={`py-3 px-3 rounded-2xl font-black text-xs flex items-center justify-center gap-1.5 transition ${
              activeSection === 'memory_bank'
                ? 'bg-[var(--primary-color)] text-white shadow-md'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
            }`}
          >
            <ImageIcon className="w-4 h-4 text-purple-500" />
            <span>Memory Bank ({liveMemoryCount})</span>
          </button>

          <button
            onClick={() => setActiveSection('tell_sneha')}
            className={`py-3 px-3 rounded-2xl font-black text-xs flex items-center justify-center gap-1.5 transition relative ${
              activeSection === 'tell_sneha'
                ? 'bg-[var(--primary-color)] text-white shadow-md'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
            }`}
          >
            <MessageSquare className="w-4 h-4 text-emerald-600" />
            <span>💬 Tell SNEHA</span>
            {caregiverRequests.filter(r => !r.resolved).length > 0 && (
              <span className="w-2 h-2 rounded-full bg-rose-500 absolute top-2 right-2 animate-ping" />
            )}
          </button>

          <button
            onClick={() => setActiveSection('cognitive_summary')}
            className={`py-3 px-3 rounded-2xl font-black text-xs flex items-center justify-center gap-1.5 transition ${
              activeSection === 'cognitive_summary'
                ? 'bg-[var(--primary-color)] text-white shadow-md'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
            }`}
          >
            <BrainCircuit className="w-4 h-4 text-cyan-600" />
            <span>Cognitive Stats</span>
          </button>

          <button
            onClick={() => setActiveSection('overview')}
            className={`py-3 px-3 rounded-2xl font-black text-xs flex items-center justify-center gap-1.5 transition ${
              activeSection === 'overview'
                ? 'bg-[var(--primary-color)] text-white shadow-md'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
            }`}
          >
            <Sliders className="w-4 h-4 text-amber-500" />
            <span>Demo Journey</span>
          </button>

        </div>
      </div>

      {/* ──────────────────────────────────────────
          SECTION: OVERVIEW / DEMO & DEBUG PANEL (PART 17)
         ────────────────────────────────────────── */}
      {activeSection === 'overview' && (
        <div className="space-y-6">
          
          {/* Top Demo State Summary Banner */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            
            {/* Box 1: Pillar 1 Status */}
            <div className="bg-white/95 backdrop-blur-xl border border-slate-200 rounded-3xl p-5 shadow-md">
              <div className="flex items-center gap-2 mb-2 text-indigo-700">
                <Sparkles className="w-5 h-5" />
                <h3 className="font-extrabold text-sm uppercase tracking-wide">Pillar 1: Personalization</h3>
              </div>
              <p className="text-xs text-slate-600 mb-3">
                Continuous engagement-driven weighting based on multi-day history (KNOW → TRY → OBSERVE → LEARN → ADAPT).
              </p>
              <div className="space-y-2">
                <div>
                  <div className="flex justify-between text-[11px] font-bold text-slate-700 mb-0.5">
                    <span>Photo Recall</span>
                    <span>{Math.round(weights.photo_recall * 100)}%</span>
                  </div>
                  <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                    <div className="bg-emerald-500 h-full rounded-full" style={{ width: `${weights.photo_recall * 100}%` }} />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-[11px] font-bold text-slate-700 mb-0.5">
                    <span>Cultural Story Recall</span>
                    <span>{Math.round(weights.story_recall * 100)}%</span>
                  </div>
                  <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                    <div className="bg-teal-500 h-full rounded-full" style={{ width: `${weights.story_recall * 100}%` }} />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-[11px] font-bold text-slate-700 mb-0.5">
                    <span>Daily Routine Recall</span>
                    <span>{Math.round(weights.routine_recall * 100)}%</span>
                  </div>
                  <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                    <div className="bg-blue-500 h-full rounded-full" style={{ width: `${weights.routine_recall * 100}%` }} />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-[11px] font-bold text-slate-700 mb-0.5">
                    <span>Object Recognition</span>
                    <span>{Math.round(weights.object_recognition * 100)}%</span>
                  </div>
                  <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                    <div className="bg-amber-500 h-full rounded-full" style={{ width: `${weights.object_recognition * 100}%` }} />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-[11px] font-bold text-slate-700 mb-0.5">
                    <span>Pattern / Sequence</span>
                    <span>{Math.round(weights.pattern_sequence * 100)}%</span>
                  </div>
                  <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                    <div className="bg-purple-500 h-full rounded-full" style={{ width: `${weights.pattern_sequence * 100}%` }} />
                  </div>
                </div>
              </div>
            </div>

            {/* Box 2: Pillar 2 Status */}
            <div className="bg-white/95 backdrop-blur-xl border border-slate-200 rounded-3xl p-5 shadow-md flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 mb-2 text-emerald-700">
                  <Heart className="w-5 h-5" />
                  <h3 className="font-extrabold text-sm uppercase tracking-wide">Pillar 2: Real-Life Context</h3>
                </div>
                <p className="text-xs text-slate-600 mb-3">
                  Acoustic speech extraction maps conversational utterances into real-life memories for cognitive engagement.
                </p>

                <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl space-y-2 text-xs">
                  <div>
                    <span className="font-bold text-slate-500 block text-[10px] uppercase">Current Session Context:</span>
                    {sessionContext ? (
                      <span className="font-extrabold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full inline-block mt-0.5">
                        {sessionContext.context_type}: {sessionContext.context_value}
                      </span>
                    ) : (
                      <span className="text-slate-400 italic font-medium">None captured yet (speak "tea garden" in patient mic)</span>
                    )}
                  </div>

                  <div>
                    <span className="font-bold text-slate-500 block text-[10px] uppercase">Engine Recommended Activity:</span>
                    <span className="font-extrabold text-slate-900 capitalize">
                      {recommendation.recommended_activity.replace('_', ' ')}
                    </span>
                  </div>

                  <div>
                    <span className="font-bold text-slate-500 block text-[10px] uppercase">Reason for Selection:</span>
                    <p className="text-[11px] text-slate-700 font-medium italic mt-0.5">
                      "{recommendation.reason}"
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-3 pt-2 border-t border-slate-100 text-[11px] text-slate-500 font-medium">
                {recommendation.matched_memory ? (
                  <span>Matched Memory: <strong>{recommendation.matched_memory.title}</strong></span>
                ) : (
                  <span>Using profile default interests</span>
                )}
              </div>
            </div>

            {/* Box 3: Pillar 3 Status */}
            <div className="bg-white/95 backdrop-blur-xl border border-slate-200 rounded-3xl p-5 shadow-md flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 mb-2 text-amber-700">
                  <ShieldCheck className="w-5 h-5" />
                  <h3 className="font-extrabold text-sm uppercase tracking-wide">Pillar 3: Multi-Signal &amp; Verification</h3>
                </div>
                <p className="text-xs text-slate-600 mb-3">
                  Safety rule: One bad session does NOT define a senior. Caregiver fatigue context is factored into longitudinal reports.
                </p>

                <div className="p-3 bg-amber-50 border border-amber-200 rounded-2xl space-y-2 text-xs">
                  <div>
                    <span className="font-bold text-amber-900 block text-[10px] uppercase">Caregiver Context Verification:</span>
                    {caregiverObservations.length > 0 ? (
                      <div className="space-y-1 mt-1">
                        {caregiverObservations.slice(0, 2).map((obs) => (
                          <div key={obs.observation_id} className="text-[11px] text-amber-950 font-semibold bg-white/80 p-1.5 rounded-lg border border-amber-200">
                            <span className="uppercase text-[9px] font-black px-1 py-0.2 rounded bg-amber-200 mr-1">{obs.category}</span>
                            "{obs.note}"
                          </div>
                        ))}
                      </div>
                    ) : (
                      <span className="text-amber-700/80 italic font-medium">No fatigue or routine observations added yet.</span>
                    )}
                  </div>

                  <div className="text-[11px] text-amber-800 font-medium">
                    Diagnostic Safety: <strong>Conservative (Non-clinical)</strong>. Single low performance will not trigger decline alert.
                  </div>
                </div>
              </div>

              <div className="mt-3 pt-2 border-t border-slate-100 flex justify-end">
                <button
                  onClick={() => setActiveSection('tell_sneha')}
                  className="text-xs font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1"
                >
                  <span>Add note in "Tell SNEHA"</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

          </div>

          {/* Internal Telemetry Log (Part 17 Debug View for Demo) */}
          <div className="bg-white/95 backdrop-blur-xl border border-slate-200 rounded-3xl p-6 shadow-md space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <Sliders className="w-5 h-5 text-[var(--primary-color)]" />
                <h3 className="font-black text-slate-900 text-base">
                  Internal Demo Telemetry Inspector (Caregiver / SIH Evaluator View)
                </h3>
              </div>
              <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                Elderly Screen Hidden • Internal Only
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-[10px] uppercase font-bold text-slate-500">Current Demo Day</span>
                <p className="text-lg font-black text-slate-900 mt-0.5">Day {demoDay}</p>
                <span className="text-[10px] text-slate-500">
                  {demoDay === 1 ? 'Initial Discovery' : demoDay === 2 ? 'Real-time Adaptation' : 'Longitudinal Synthesis'}
                </span>
              </div>

              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-[10px] uppercase font-bold text-slate-500">Session Context</span>
                <p className="text-lg font-black text-emerald-800 mt-0.5">
                  {sessionContext ? sessionContext.context_value : 'None'}
                </p>
                <span className="text-[10px] text-slate-500">Extracted from patient speech</span>
              </div>

              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-[10px] uppercase font-bold text-slate-500">Target Activity</span>
                <p className="text-lg font-black text-blue-900 mt-0.5 capitalize">
                  {recommendation.recommended_activity.replace('_', ' ')}
                </p>
                <span className="text-[10px] text-slate-500">Context + History Match</span>
              </div>

              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-[10px] uppercase font-bold text-slate-500">Adaptation Events</span>
                <p className="text-lg font-black text-purple-900 mt-0.5">{adaptations.length}</p>
                <span className="text-[10px] text-slate-500">Real-time level shifts</span>
              </div>
            </div>

            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 text-xs space-y-2">
              <div className="font-extrabold text-slate-900 flex items-center gap-1.5">
                <Eye className="w-4 h-4 text-emerald-600" />
                <span>Why was this activity selected for Day {demoDay}?</span>
              </div>
              <p className="text-slate-700 leading-relaxed font-medium">
                {recommendation.reason}
              </p>
            </div>
          </div>

        </div>
      )}

      {/* ──────────────────────────────────────────
          SECTION: "TELL SNEHA" / CAREGIVER FEEDBACK (PART 10, 11, 12)
         ────────────────────────────────────────── */}
      {activeSection === 'tell_sneha' && (
        <div className="space-y-6">
          
          {/* Header Card */}
          <div className="bg-white/95 backdrop-blur-xl border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-md">
            <div className="border-b border-slate-200 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
                    <MessageSquare className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">
                      💬 Tell SNEHA (Dedicated Caregiver Channel)
                    </h2>
                    <p className="text-xs text-slate-500">
                      Separate from the senior's voice interface. Caregivers provide observations, verify fatigue, and upload requested memories.
                    </p>
                  </div>
                </div>
              </div>

              <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-black self-start sm:self-auto">
                Caregiver Verification Active
              </span>
            </div>

            {/* SNEHA Proactive Requests from Caregiver (Part 11) */}
            {caregiverRequests.length > 0 && (
              <div className="mt-6 space-y-3">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  <span>SNEHA Proactive Requests for Demo Patient</span>
                </h3>

                <div className="space-y-2.5">
                  {caregiverRequests.map((req) => (
                    <div 
                      key={req.request_id}
                      className={`p-4 rounded-2xl border transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        req.resolved 
                          ? 'bg-slate-50 border-slate-200 opacity-60' 
                          : 'bg-gradient-to-r from-amber-50 to-orange-50 border-amber-300 shadow-sm'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                            req.resolved ? 'bg-slate-200 text-slate-700' : 'bg-amber-200 text-amber-900'
                          }`}>
                            {req.category} request
                          </span>
                          <span className="text-[11px] text-slate-500 font-medium">Triggered by: {req.trigger_reason}</span>
                        </div>
                        <p className="text-xs sm:text-sm font-bold text-slate-900">
                          {req.message}
                        </p>
                      </div>

                      {!req.resolved ? (
                        <div className="flex items-center gap-2 flex-wrap">
                          <button
                            onClick={() => {
                              setMemoryType(req.category === 'video' ? 'video' : 'photo');
                              setMemoryTitle('Family Tea Garden Moment');
                              setMemoryCategory('Family');
                              setShowAddMemoryModal(true);
                            }}
                            className="px-3 py-1.5 rounded-xl bg-[var(--primary-color)] hover:bg-[var(--primary-hover)] text-white text-xs font-bold transition shadow-sm"
                          >
                            + Add {req.category === 'video' ? 'Video' : 'Photo'}
                          </button>
                          <button
                            onClick={() => resolveCaregiverRequest(req.request_id)}
                            className="px-3 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold transition"
                          >
                            Dismiss
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          <span>Fulfilled</span>
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Caregiver Observation / Feedback Input Form (Part 10 & 12) */}
            <form onSubmit={handleAddObservation} className="mt-8 space-y-4 pt-6 border-t border-slate-200">
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-1">
                  Log Real-Life Caregiver Observation / Note (Pillar 3)
                </label>
                <p className="text-xs text-slate-500 mb-2">
                  When the senior appears fatigued, restless, or happy, record it here so SNEHA's reports distinguish fatigue from cognitive decline.
                </p>

                {/* Quick chip buttons for demonstration */}
                <div className="flex items-center gap-2 flex-wrap mb-3">
                  <span className="text-[11px] font-bold text-slate-400">Quick suggestions:</span>
                  {[
                    { text: 'Patient was tired today', cat: 'fatigue' as const },
                    { text: 'Slept restlessly last night', cat: 'sleep' as const },
                    { text: 'In high spirits after family call', cat: 'mood' as const },
                    { text: 'Took morning medicine late', cat: 'medication' as const },
                    { text: 'Enjoyed morning tea walk in garden', cat: 'routine' as const }
                  ].map((chip, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleQuickChip(chip.text, chip.cat)}
                      className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200 transition"
                    >
                      + {chip.text}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div className="sm:col-span-3">
                    <input
                      type="text"
                      value={obsNote}
                      onChange={(e) => setObsNote(e.target.value)}
                      placeholder="e.g. Patient was tired today / enjoyed looking at old photo album..."
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[var(--primary-color)]"
                    />
                  </div>

                  <div>
                    <select
                      value={obsCategory}
                      onChange={(e) => setObsCategory(e.target.value as any)}
                      className="w-full px-3 py-3 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[var(--primary-color)]"
                    >
                      <option value="fatigue">Category: Fatigue</option>
                      <option value="mood">Category: Mood</option>
                      <option value="sleep">Category: Sleep</option>
                      <option value="routine">Category: Routine</option>
                      <option value="medication">Category: Medication</option>
                      <option value="discomfort_illness">Category: Discomfort / illness</option>
                      <option value="event">Category: Significant event</option>
                      <option value="environment">Category: Environment</option>
                      <option value="general">Category: General</option>
                    </select>
                  </div>
                </div>

                <label className="mt-3 flex flex-col sm:flex-row sm:items-center gap-2 text-xs font-bold text-slate-700">
                  <span>Effect on today's activities</span>
                  <select
                    value={obsEffect}
                    onChange={(e) => setObsEffect(e.target.value as typeof obsEffect)}
                    className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[var(--primary-color)]"
                  >
                    <option value="">Not sure</option>
                    <option value="0">Not affecting activities</option>
                    <option value="1">A little (shorter, easier session)</option>
                    <option value="2">A lot (suggest rest today)</option>
                  </select>
                </label>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={!obsNote.trim()}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-extrabold text-xs shadow-md transition"
                >
                  <Save className="w-4 h-4" />
                  <span>Record Observation</span>
                </button>
              </div>
            </form>

            {/* Observation Log History */}
            <div className="mt-8 pt-6 border-t border-slate-200">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 mb-3 flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-slate-500" />
                <span>Recorded Caregiver Observations History</span>
              </h3>

              {caregiverObservations.length > 0 ? (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {caregiverObservations.map((obs) => (
                    <div 
                      key={obs.observation_id}
                      className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs flex items-start justify-between gap-3"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="uppercase text-[9px] font-black px-2 py-0.5 rounded-full bg-[var(--primary-color)] text-white">
                            {obs.category}
                          </span>
                          <span className="text-slate-400 text-[11px]">{obs.timestamp}</span>
                        </div>
                        <p className="font-semibold text-slate-900 mt-1">"{obs.note}"</p>
                      </div>
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full whitespace-nowrap">
                        Verified by Caregiver
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 italic">No caregiver observations recorded yet.</p>
              )}
            </div>

          </div>

        </div>
      )}

      {/* ──────────────────────────────────────────
          SECTION: PERSONAL MEMORY BANK (PART 2)
         ────────────────────────────────────────── */}
      {activeSection === 'memory_bank' && <MemoryBankPanel />}

      {/* ──────────────────────────────────────────
          SECTION 1: CAREGIVER PROFILE & EMERGENCY SETUP
         ────────────────────────────────────────── */}
      {activeSection === 'caregiver_profile' && (
        <div className="bg-white/95 backdrop-blur-xl border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-md space-y-6">
          <div className="border-b border-slate-200 pb-4">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-600" />
                  <span>Caregiver Profile &amp; Emergency Configuration</span>
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-1">
                  Manage your caregiver identity, emergency contact numbers, alert channels, and personalized instructions for SNEHA.
                </p>
              </div>
              <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold border border-emerald-300">
                Active Guardian
              </span>
            </div>
          </div>

          <form onSubmit={handleSaveCaregiverProfile} className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              
              {/* Caregiver Name */}
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-2">
                  Caregiver Full Name *
                </label>
                <input
                  type="text"
                  value={cgName}
                  onChange={(e) => setCgName(e.target.value)}
                  required
                  placeholder="e.g. Ananya Baruah / Priya Sharma"
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              {/* Relationship to Patient */}
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-2">
                  Relationship to Patient *
                </label>
                <input
                  type="text"
                  value={cgRelation}
                  onChange={(e) => setCgRelation(e.target.value)}
                  required
                  placeholder="e.g. Daughter & Primary Caregiver, Son, Spouse, Nurse"
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              {/* Primary Contact Phone */}
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-2">
                  Primary Contact Phone *
                </label>
                <input
                  type="tel"
                  value={cgPhone}
                  onChange={(e) => setCgPhone(e.target.value)}
                  required
                  placeholder="+91 98230 11234"
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              {/* Emergency Contact Phone */}
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-2">
                  Secondary Emergency Phone *
                </label>
                <input
                  type="tel"
                  value={cgEmergency}
                  onChange={(e) => setCgEmergency(e.target.value)}
                  required
                  placeholder="+91 94152 44321"
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              {/* Email */}
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-2">
                  Email Address (Optional)
                </label>
                <input
                  type="email"
                  value={cgEmail}
                  onChange={(e) => setCgEmail(e.target.value)}
                  placeholder="caregiver@family.in"
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              {/* Preferred Channel */}
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-2">
                  Emergency Alert Channel
                </label>
                <select
                  value={cgContactMethod}
                  onChange={(e) => setCgContactMethod(e.target.value as 'phone' | 'whatsapp' | 'sms')}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                >
                  <option value="whatsapp">WhatsApp Direct Message (Instant)</option>
                  <option value="phone">Immediate Voice Call</option>
                  <option value="sms">SMS Text Alert</option>
                </select>
              </div>
            </div>

            {/* Notification Toggles */}
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl space-y-3">
              <h3 className="text-xs font-black uppercase tracking-wider text-emerald-900 flex items-center gap-2">
                <Bell className="w-4 h-4 text-emerald-700" />
                <span>Automated SNEHA Caregiver Alert System</span>
              </h3>
              
              <div className="flex flex-col sm:flex-row gap-4">
                <label className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cgAlerts}
                    onChange={(e) => setCgAlerts(e.target.checked)}
                    className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>Receive Emergency Fall / Distress Alerts</span>
                </label>

                <label className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cgDailyReports}
                    onChange={(e) => setCgDailyReports(e.target.checked)}
                    className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>Receive Daily Vitality &amp; Cognitive Summary (8:00 PM)</span>
                </label>
              </div>
            </div>

            {/* Notes for SNEHA AI */}
            <div>
              <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-2">
                Special Caregiver Instructions &amp; Memory Notes for SNEHA AI
              </label>
              <textarea
                rows={3}
                value={cgNotes}
                onChange={(e) => setCgNotes(e.target.value)}
                placeholder="e.g. Deuta is happiest when addressed with respect as 'Deuta'. If he feels tired or agitated in the afternoon, gently reminisce about his morning chai and garden walk."
                className="w-full px-4 py-3 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600 leading-relaxed"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                SNEHA's neural companion engine consults these instructions to customize conversational interactions with the senior.
              </p>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm shadow-md transition active:scale-95"
              >
                <Save className="w-4 h-4" />
                <span>Save Caregiver Profile</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ──────────────────────────────────────────
          SECTION 2: PATIENT SETUP (CAREGIVER SETS ALL THINGS)
         ────────────────────────────────────────── */}
      {activeSection === 'patient_details' && (
        <div className="bg-white/95 backdrop-blur-xl border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-md space-y-6">
          <div className="border-b border-slate-200 pb-4">
            <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <User className="w-5 h-5 text-[var(--primary-color)]" />
              <span>Patient Configuration Hub (Caregiver Sets All Things)</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Configure personal identity, homeland language, cultural video theme, and sensory accessibility for your loved one.
            </p>
          </div>

          <form onSubmit={handleSavePatientDetails} className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              
              {/* Full Name */}
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-2">
                  Patient Full Name *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  placeholder="e.g. Bhaben Chandra Baruah"
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[var(--primary-color)]"
                />
              </div>

              {/* Honorific */}
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-2">
                  Honorific Title (Affectionate Address)
                </label>
                <input
                  type="text"
                  value={honorific}
                  onChange={(e) => setHonorific(e.target.value)}
                  placeholder="e.g. Dada ji, Deuta, Appa, Thatha, Ka Pu"
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[var(--primary-color)]"
                />
              </div>

              {/* Age */}
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-2">
                  Age (Years) *
                </label>
                <input
                  type="number"
                  min="50"
                  max="115"
                  value={age}
                  onChange={(e) => setAge(Number(e.target.value))}
                  required
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[var(--primary-color)]"
                />
              </div>

              {/* Gender */}
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-2">
                  Gender
                </label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[var(--primary-color)]"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              {/* Primary Language */}
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-2">
                  Primary Spoken Language *
                </label>
                <select
                  value={primaryLanguage}
                  onChange={(e) => setPrimaryLang(e.target.value as SupportedLanguage)}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[var(--primary-color)]"
                >
                  {SUPPORTED_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.name} ({l.nativeName})
                    </option>
                  ))}
                </select>
              </div>

              {/* Regional Homeland Theme */}
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-2 flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5 text-amber-600" />
                  <span>Cultural Homeland Theme &amp; Wallpaper</span>
                </label>
                <select
                  value={selectedTheme}
                  onChange={(e) => setSelectedTheme(e.target.value as RegionalThemeId)}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[var(--primary-color)]"
                >
                  {Object.values(REGIONAL_THEMES).map((th) => (
                    <option key={th.id} value={th.id}>
                      {th.name} ({th.stateLabel}) — {th.culturalMotif}
                    </option>
                  ))}
                </select>
              </div>

              {/* Hometown / Region */}
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-2">
                  Hometown / Cultural Roots
                </label>
                <input
                  type="text"
                  value={hometown}
                  onChange={(e) => setHometown(e.target.value)}
                  placeholder="e.g. Guwahati, Assam / Varanasi, UP"
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[var(--primary-color)]"
                />
              </div>

              {/* Interests */}
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-2">
                  Interests &amp; Fond Topics (Comma separated)
                </label>
                <input
                  type="text"
                  value={interestsText}
                  onChange={(e) => setInterestsText(e.target.value)}
                  placeholder="e.g. Tea Gardens, Bihu Dance, Sanskrit, Gardening"
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[var(--primary-color)]"
                />
              </div>

              {/* Favorite Food */}
              <div className="sm:col-span-2">
                <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-2">
                  Favourite Food &amp; Traditional Delicacies (Comma separated)
                </label>
                <input
                  type="text"
                  value={foodText}
                  onChange={(e) => setFoodText(e.target.value)}
                  placeholder="e.g. Assam Chai, Pitha, Masor Tenga, Banarasi Chaat"
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[var(--primary-color)]"
                />
              </div>
            </div>

            {/* Sensory Accessibility & Voice Tuning */}
            <div className="pt-6 border-t border-slate-200">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 mb-3 flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-indigo-600" />
                <span>Sensory Accessibility &amp; SNEHA Voice Tuning</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 p-4 bg-slate-50 border border-slate-200 rounded-2xl">
                {/* Voice Speed */}
                <div>
                  <div className="flex justify-between items-center mb-1 text-xs font-bold text-slate-700">
                    <span>SNEHA Speaking Speed</span>
                    <span className="text-indigo-600 font-extrabold">{voiceSpeed}x</span>
                  </div>
                  <input
                    type="range"
                    min="0.75"
                    max="1.15"
                    step="0.05"
                    value={voiceSpeed}
                    onChange={(e) => setVoiceSpeed(Number(e.target.value))}
                    className="w-full accent-indigo-600"
                  />
                  <span className="text-[10px] text-slate-500">Slower pace reduces cognitive overload</span>
                </div>

                {/* Font Size Preference */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Font Size for Senior
                  </label>
                  <select
                    value={fontSize}
                    onChange={(e) => setFontSize(e.target.value as any)}
                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-semibold"
                  >
                    <option value="normal">Normal (Standard)</option>
                    <option value="large">Large (Recommended for Seniors)</option>
                    <option value="extra-large">Extra Large (High Visibility)</option>
                  </select>
                </div>

                {/* High Contrast Mode */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    High-Contrast Color Mode
                  </label>
                  <button
                    type="button"
                    onClick={() => setHighContrast(!highContrast)}
                    className={`w-full py-2 px-3 rounded-xl text-xs font-bold border transition flex items-center justify-center gap-2 ${
                      highContrast
                        ? 'bg-amber-400 text-black border-amber-500 shadow-xs'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    <SunMedium className="w-4 h-4" />
                    <span>{highContrast ? 'High Contrast Active' : 'Standard Contrast'}</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-4">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[var(--primary-color)] hover:bg-[var(--primary-hover)] text-white font-extrabold text-sm shadow-md transition active:scale-95"
              >
                <Save className="w-4 h-4" />
                <span>Save All Patient Configurations</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ──────────────────────────────────────────
          SECTION 3: DAILY ROUTINE & RECALL SCHEDULE
         ────────────────────────────────────────── */}
      {activeSection === 'routine_schedule' && (
        <div className="bg-white/95 backdrop-blur-xl border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-md space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <Clock className="w-5 h-5 text-indigo-600" />
                <span>Daily Habit Routine &amp; Contextual Recall Schedule</span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Caregiver sets the senior's daily habit milestones. SNEHA integrates these with gentle memory prompts throughout the day.
              </p>
            </div>

            <button
              onClick={() => setShowAddRoutineModal(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-bold shadow-md transition active:scale-95 self-start sm:self-auto"
            >
              <Plus className="w-4 h-4" />
              <span>Add Routine Step</span>
            </button>
          </div>

          {/* Routine List */}
          <div className="space-y-3">
            {(profile.routine || []).map((item) => (
              <div 
                key={item.id}
                className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xs hover:shadow-md transition flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start sm:items-center gap-3">
                  <div className="px-3 py-2 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-900 font-extrabold text-sm whitespace-nowrap">
                    {item.time}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-extrabold text-slate-900">{item.activity}</span>
                      <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-300">
                        {item.category}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1 italic">
                      Prompt: "{item.contextualPrompt}"
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => deleteRoutineItem(item.id)}
                  className="p-2 text-rose-500 hover:bg-rose-50 rounded-xl transition self-end sm:self-center"
                  title="Delete routine item"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          {/* Add Routine Modal */}
          {showAddRoutineModal && (
            <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 border border-slate-200 animate-in zoom-in-95">
                <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                  <Clock className="w-5 h-5 text-indigo-600" />
                  <span>Add Daily Routine Step</span>
                </h3>

                <form onSubmit={handleAddRoutine} className="space-y-4 text-xs sm:text-sm">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-700 mb-1 font-bold">Time (e.g. 07:30 AM) *</label>
                      <input
                        type="text"
                        value={routineTime}
                        onChange={(e) => setRoutineTime(e.target.value)}
                        required
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-700 mb-1 font-bold">Category</label>
                      <select
                        value={routineCategory}
                        onChange={(e) => setRoutineCategory(e.target.value as any)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl"
                      >
                        <option value="wake">Wake &amp; Fresh</option>
                        <option value="tea">Tea / Coffee</option>
                        <option value="prayer">Prayer / Namghar</option>
                        <option value="walk">Morning/Evening Walk</option>
                        <option value="meal">Meal / Lunch / Dinner</option>
                        <option value="rest">Afternoon Rest</option>
                        <option value="evening">Evening Leisure</option>
                        <option value="sleep">Bedtime Sleep</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-slate-700 mb-1 font-bold">Activity Description *</label>
                    <input
                      type="text"
                      value={routineActivity}
                      onChange={(e) => setRoutineActivity(e.target.value)}
                      required
                      placeholder="e.g. Morning Ginger Chai in Veranda"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-700 mb-1 font-bold">Gentle Recall Prompt for SNEHA</label>
                    <input
                      type="text"
                      value={routinePrompt}
                      onChange={(e) => setRoutinePrompt(e.target.value)}
                      placeholder="e.g. Dada ji, how was your warm cup of ginger tea today?"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                    <button
                      type="button"
                      onClick={() => setShowAddRoutineModal(false)}
                      className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-bold"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold shadow-md transition"
                    >
                      Save Routine Step
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ──────────────────────────────────────────
          SECTION 4: MEDICATIONS & INDEPENDENT CARE
         ────────────────────────────────────────── */}
      {activeSection === 'medication_safety' && (
        <div className="bg-white/95 backdrop-blur-xl border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-md space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <Pill className="w-5 h-5 text-rose-600" />
                <span>Strictly Independent Medication &amp; Health Reminders</span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Medical schedule set by caregiver. Isolated from cognitive exercises to guarantee patient safety.
              </p>
            </div>

            <button
              onClick={() => setShowAddReminderModal(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-bold shadow-md transition active:scale-95 self-start sm:self-auto"
            >
              <Plus className="w-4 h-4" />
              <span>Add Care Reminder</span>
            </button>
          </div>

          {/* Reminders Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {(independentReminders || []).map((rem) => (
              <div
                key={rem.id}
                className={`p-5 rounded-2xl border transition flex flex-col justify-between gap-3 ${
                  rem.isTaken 
                    ? 'bg-emerald-50/70 border-emerald-200' 
                    : 'bg-white border-slate-200 shadow-xs hover:shadow-md'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="px-2.5 py-1 rounded-xl bg-rose-100 text-rose-800 text-xs font-extrabold flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{rem.scheduledTime}</span>
                    </span>
                    <span className="text-[10px] uppercase font-black px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                      {rem.category}
                    </span>
                  </div>
                  <h4 className="text-sm font-black text-slate-900">{rem.title}</h4>
                  <p className="text-xs text-slate-600 mt-1">{rem.details}</p>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                  <button
                    onClick={() => toggleReminderStatus(rem.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                      rem.isTaken 
                        ? 'bg-emerald-600 text-white' 
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{rem.isTaken ? 'Taken' : 'Mark Taken'}</span>
                  </button>

                  <button
                    onClick={() => deleteIndependentReminder(rem.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg transition"
                    title="Delete reminder"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Add Reminder Modal */}
          {showAddReminderModal && (
            <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 border border-slate-200 animate-in zoom-in-95">
                <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                  <Pill className="w-5 h-5 text-rose-600" />
                  <span>Add Medication / Care Reminder</span>
                </h3>

                <form onSubmit={handleAddReminder} className="space-y-4 text-xs sm:text-sm">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-700 mb-1 font-bold">Scheduled Time *</label>
                      <input
                        type="text"
                        value={reminderTime}
                        onChange={(e) => setReminderTime(e.target.value)}
                        required
                        placeholder="08:30 AM"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-700 mb-1 font-bold">Category</label>
                      <select
                        value={reminderCategory}
                        onChange={(e) => setReminderCategory(e.target.value as any)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl"
                      >
                        <option value="medication">Medication / Tablet</option>
                        <option value="hydration">Hydration / Water</option>
                        <option value="vitals">Vitals / Blood Pressure</option>
                        <option value="doctor">Doctor Consultation</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-slate-700 mb-1 font-bold">Reminder Title *</label>
                    <input
                      type="text"
                      value={reminderTitle}
                      onChange={(e) => setReminderTitle(e.target.value)}
                      required
                      placeholder="e.g. Morning BP Tablet (Telmisartan 40mg)"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-700 mb-1 font-bold">Details / Instructions</label>
                    <input
                      type="text"
                      value={reminderDetails}
                      onChange={(e) => setReminderDetails(e.target.value)}
                      placeholder="e.g. Take with warm water right after breakfast"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                    <button
                      type="button"
                      onClick={() => setShowAddReminderModal(false)}
                      className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-bold"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold shadow-md transition"
                    >
                      Save Reminder
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ──────────────────────────────────────────
          SECTION: FAMILY MEMBERS (EXISTING)
         ────────────────────────────────────────── */}
      {activeSection === 'family_members' && (
        <div className="bg-white/95 backdrop-blur-xl border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-md space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <Users className="w-5 h-5 text-[var(--primary-color)]" />
                <span>Family Members Directory</span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Add photos and details of children, grandchildren, and caregivers for SNEHA's memory recall tests.
              </p>
            </div>

            <button
              onClick={() => setShowAddMemberModal(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-md transition active:scale-95 self-start sm:self-auto"
            >
              <Plus className="w-4 h-4" />
              <span>Add Family Member</span>
            </button>
          </div>

          {/* Members Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
            {(profile.familyMembers || []).map((member) => (
              <div 
                key={member.id}
                className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition flex flex-col"
              >
                <div className="h-44 bg-slate-100 relative overflow-hidden">
                  <MediaImage
                    mediaId={member.photoMediaId}
                    url={member.photoUrl}
                    alt={member.name}
                    name={member.name}
                    className="w-full h-full object-cover text-4xl"
                  />
                  <span className="absolute top-2.5 right-2.5 px-3 py-1 rounded-full bg-black/60 backdrop-blur-md text-white font-bold text-xs">
                    {member.relation}
                  </span>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900">
                      {member.name}
                    </h3>
                    {member.phoneNumber && (
                      <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                        <span>{member.phoneNumber}</span>
                      </p>
                    )}
                    {member.favoriteSharedMemory && (
                      <p className="text-xs text-slate-600 mt-2 bg-slate-50 p-2.5 rounded-xl border border-slate-100 italic">
                        "{member.favoriteSharedMemory}"
                      </p>
                    )}
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex justify-end">
                    <button
                      onClick={() => handleDeleteFamilyMember(member.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                      title="Remove Member"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Add Family Member Modal */}
          {showAddMemberModal && (
            <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl space-y-6 border border-slate-200 max-h-[90vh] overflow-y-auto animate-in zoom-in-95">
                <div className="border-b border-slate-200 pb-3">
                  <h3 className="text-xl font-bold text-slate-900">
                    Add Family Member
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Enter the name, relation, photo, and memory for cognitive testing.
                  </p>
                </div>

                <form onSubmit={handleAddFamilyMember} className="space-y-4">
                  <div className="flex items-center gap-4">
                    {newMemberPhoto ? (
                      <img
                        src={newMemberPhoto}
                        alt="Preview"
                        className="w-20 h-20 rounded-2xl object-cover border-2 border-slate-200 shadow-sm"
                      />
                    ) : (
                      <div className="w-20 h-20 rounded-2xl border-2 border-dashed border-slate-300 flex items-center justify-center text-[11px] text-slate-400 text-center">No photo</div>
                    )}
                    <div>
                      <label 
                        htmlFor="new-member-photo-input"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer border border-slate-300 transition"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Upload Photo</span>
                      </label>
                      <input
                        id="new-member-photo-input"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleMemberPhotoFileChange}
                        className="hidden"
                      />
                      <p className="text-[11px] text-slate-400 mt-1">Optional. JPEG, PNG or WebP, up to 10 MB, kept on this device.</p>
                    </div>
                  </div>

                  {newMemberPhotoFile && (
                    <label className="flex items-start gap-2 text-xs text-slate-800">
                      <input type="checkbox" checked={newMemberPhotoConsent} onChange={e => setNewMemberPhotoConsent(e.target.checked)} className="mt-0.5" />
                      <span>{CONSENT_STATEMENT_V1}</span>
                    </label>
                  )}
                  {newMemberError && <p role="alert" className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">{newMemberError}</p>}

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      value={newMemberName}
                      onChange={(e) => setNewMemberName(e.target.value)}
                      required
                      placeholder="e.g. Priya Baruah"
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Relation
                      </label>
                      <select
                        value={newMemberRelation}
                        onChange={(e) => setNewMemberRelation(e.target.value)}
                        className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900"
                      >
                        <option value="Daughter">Daughter</option>
                        <option value="Son">Son</option>
                        <option value="Grandson">Grandson</option>
                        <option value="Granddaughter">Granddaughter</option>
                        <option value="Spouse">Spouse</option>
                        <option value="Brother">Brother</option>
                        <option value="Sister">Sister</option>
                        <option value="Caregiver">Caregiver</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Phone Number
                      </label>
                      <input
                        type="tel"
                        value={newMemberPhone}
                        onChange={(e) => setNewMemberPhone(e.target.value)}
                        placeholder="+91 98765 43210"
                        className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Special Shared Memory
                    </label>
                    <textarea
                      rows={2}
                      value={newMemberMemory}
                      onChange={(e) => setNewMemberMemory(e.target.value)}
                      placeholder="e.g. Calls every evening at 7 PM and loves to drink Assam chai together."
                      className="w-full px-4 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
                    <button
                      type="button"
                      onClick={() => setShowAddMemberModal(false)}
                      className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-bold text-xs"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-md transition"
                    >
                      Save Member
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ──────────────────────────────────────────
          SECTION: COGNITIVE SUMMARY (EXISTING)
         ────────────────────────────────────────── */}
      {activeSection === 'cognitive_summary' && (
        <div className="bg-white/95 backdrop-blur-xl border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-md space-y-6">
          <div className="border-b border-slate-200 pb-4">
            <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <BrainCircuit className="w-5 h-5 text-[var(--primary-color)]" />
              <span>Patient Activity Overview</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Counts of recorded activity sessions. Rates and trends are in the Activity Summary Report.
            </p>
          </div>

          <DayByDayProgress />

          <AnalyticsPanel />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200">
              <span className="text-xs font-bold text-emerald-800 uppercase">Activity Sessions Recorded</span>
              <p className="text-3xl font-black text-emerald-900 mt-1">
                {activitySummary.sessions.started}
              </p>
              <p className="text-xs text-emerald-700 mt-1">{activitySummary.items.responded} items answered</p>
            </div>

            <div className="p-5 rounded-2xl bg-blue-50 border border-blue-200">
              <span className="text-xs font-bold text-blue-800 uppercase">Legacy Results Logged</span>
              <p className="text-3xl font-black text-blue-900 mt-1">
                {activityResults.length}
              </p>
              <p className="text-xs text-blue-700 mt-1">Correct answers only (older log)</p>
            </div>

            <div className="p-5 rounded-2xl bg-amber-50 border border-amber-200">
              <span className="text-xs font-bold text-amber-800 uppercase">Mother Tongue Engagement</span>
              <p className="text-3xl font-black text-amber-900 mt-1">
                {profile.primaryLanguage.toUpperCase()}
              </p>
              <p className="text-xs text-amber-700 mt-1">Active acoustic speech model</p>
            </div>
          </div>

          {/* Module 4: Current Adaptive Difficulty Levels */}
          <div className="border-t border-slate-200 pt-6">
            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2 mb-3">
              <Sparkles className="w-4 h-4 text-amber-600" />
              <span>Module 4: Cognitive Engine Adaptive Difficulty Levels</span>
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {[
                { name: 'Photo Recall', key: 'photo_recall' as const, color: 'text-red-700 bg-red-50 border-red-200' },
                { name: 'Cultural Story', key: 'story_recall' as const, color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
                { name: 'Daily Routine', key: 'routine_recall' as const, color: 'text-amber-700 bg-amber-50 border-amber-200' },
                { name: 'Object Naming', key: 'object_recognition' as const, color: 'text-blue-700 bg-blue-50 border-blue-200' },
                { name: 'Pattern Steps', key: 'pattern_sequence' as const, color: 'text-purple-700 bg-purple-50 border-purple-200' },
              ].map(item => (
                <div key={item.key} className={`p-3.5 rounded-2xl border ${item.color} text-center`}>
                  <p className="text-xs font-bold">{item.name}</p>
                  <p className="text-2xl font-black mt-1">Level {activityDifficulty[item.key] || 1}</p>
                  <span className="text-[10px] uppercase font-bold opacity-80">
                    {activityDifficulty[item.key] === 1 ? 'Gentle (2 Items)' : activityDifficulty[item.key] === 2 ? 'Medium (3 Items)' : 'Mastery (4 Items)'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Live Activity Results */}
          <div className="border-t border-slate-200 pt-6">
            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2 mb-3">
              <Clock className="w-4 h-4 text-[var(--primary-color)]" />
              <span>Legacy Activity Log (correct answers only, not used in reports)</span>
            </h3>

            {activityResults.length > 0 ? (
              <div className="overflow-x-auto border border-slate-200 rounded-2xl">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-100 text-slate-800 font-extrabold border-b border-slate-200">
                    <tr>
                      <th className="p-3">Session Tag</th>
                      <th className="p-3">Activity</th>
                      <th className="p-3">Difficulty</th>
                      <th className="p-3">Attempts</th>
                      <th className="p-3">Response Time</th>
                      <th className="p-3">Signal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {activityResults.slice(-8).reverse().map((r, i) => (
                      <tr key={i} className="hover:bg-slate-50">
                        <td className="p-3 font-bold text-[var(--primary-color)]">{r.session_id}</td>
                        <td className="p-3 capitalize">{r.activity_type.replace('_', ' ')}</td>
                        <td className="p-3">Level {r.difficulty}</td>
                        <td className="p-3 font-bold">{r.attempts}</td>
                        <td className="p-3">{Math.round(r.response_time / 1000)}s</td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                            r.engagement_signal === 'high' ? 'bg-emerald-100 text-emerald-800' :
                            r.engagement_signal === 'hesitant' ? 'bg-amber-100 text-amber-800' :
                            r.engagement_signal === 'fatigued' ? 'bg-rose-100 text-rose-800' : 'bg-blue-100 text-blue-800'
                          }`}>
                            {r.engagement_signal}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-4 bg-slate-50 rounded-2xl text-center text-xs text-slate-500 font-medium">
                No activity results stored yet. Complete activities in "Mind Activities" to generate data.
              </div>
            )}
          </div>

          <div className="flex justify-end pt-4">
            <button
              onClick={() => setMode('doctor')}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-[var(--primary-color)] hover:bg-[var(--primary-hover)] text-white font-extrabold text-sm shadow-md transition"
            >
              <FileText className="w-4 h-4 text-amber-300" />
              <span>Open Activity Summary Report</span>
            </button>
          </div>
        </div>
      )}

    </div>
  );
};
