import { CaregiverProfile, PatientProfile } from '../types/sneha';
import { newId } from '../utils/id';

/** Starting state for a fresh install: no patient data until a caregiver enters it. */
export function createEmptyProfile(): PatientProfile {
  return {
    id: newId(),
    name: '',
    honorific: '',
    age: 0,
    gender: '',
    primaryLanguage: 'en',
    hometown: '',
    pastProfession: '',
    interests: [],
    favoriteMusic: [],
    favoriteFood: [],
    favoriteFestivals: [],
    nostalgicMemories: [],
    familyMembers: [],
    routine: [],
    fontSizePreference: 'large',
    highContrastMode: false,
    voiceSpeed: 0.95,
    timeZone: 'Asia/Kolkata'
  };
}

export function createEmptyCaregiverProfile(): CaregiverProfile {
  return {
    id: newId(),
    name: '',
    relation: '',
    phoneNumber: '',
    emergencyContact: '',
    receiveEmergencyAlerts: false,
    receiveDailyReports: false,
    preferredContactMethod: 'phone',
    sessionDurationSeconds: 60
  };
}
