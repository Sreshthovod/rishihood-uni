/**
 * SYNTHETIC DEMO CONTENT. These people and details are fictional.
 * Used only by the explicit "Load synthetic demo patient" action (see data/demoPatient.ts),
 * never as defaults for a real patient.
 */
import {
  PatientProfile,
  CaregiverProfile,
  MemoryItem,
  IndependentCareReminder,
  ContextualInteraction
} from '../types/sneha';

export const INITIAL_PROFILE: PatientProfile = {
  id: 'patient-001',
  name: 'Bhaben Chandra Baruah',
  honorific: 'দেউতা (Deuta)',
  age: 74,
  gender: 'Male',
  primaryLanguage: 'as',
  hometown: 'Guwahati, Assam (North East India)',
  pastProfession: 'Senior School Headmaster & Sanskrit Scholar (38 years service)',
  interests: [
    'Assamese Bihu folk songs & Dr. Bhupen Hazarika classics',
    'Morning tea garden walks & Orchid nursery',
    'Tulsi prayer & Namghar kirtan',
    'Old radio broadcasts on AIR Guwahati',
    'Brahmaputra river sunset reminiscence'
  ],
  favoriteMusic: [
    'Pandit Bhimsen Joshi - Miyan Ki Todi',
    'M.S. Subbulakshmi - Suprabhatam',
    'Mohammed Rafi & Lata Mangeshkar classics',
    'Kishore Kumar acoustic melodies'
  ],
  favoriteFood: [
    'Hot Ginger & Cardamom Masala Chai',
    'Crisp Moong Dal Halwa',
    'Banarasi Tamatar Chaat',
    'Warm Khichdi with Pure Cow Ghee'
  ],
  favoriteFestivals: [
    'Diwali (Festival of Lights)',
    'Holi in Varanasi Ghats',
    'Makara Sankranti Kite Flying',
    'Navratri & Durga Puja'
  ],
  nostalgicMemories: [
    'Walking down Dashashwamedh Ghat in 1968 with father',
    'Receiving the State Best Teacher Gold Medal in 1994',
    'Wedding day in Lucknow with Gayatri in winter 1978',
    'Teaching grandson Aarav how to fly paper kites on terrace'
  ],
  familyMembers: [
    {
      id: 'fam-1',
      name: 'Priya Sharma (Verma)',
      relation: 'Daughter',
      nickname: 'Guddi',
      location: 'Pune, Maharashtra',
      photoUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=400&q=80',
      favoriteSharedMemory: 'Making sweet pedas together for Diwali',
      phoneNumber: '+91 98230 11234'
    },
    {
      id: 'fam-2',
      name: 'Aarav Verma',
      relation: 'Grandson',
      nickname: 'Chintu',
      location: 'Pune (College)',
      photoUrl: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=400&q=80',
      favoriteSharedMemory: 'Playing carrom on rainy Sunday mornings',
      phoneNumber: '+91 98450 99881'
    },
    {
      id: 'fam-3',
      name: 'Suresh Sharma',
      relation: 'Younger Brother',
      nickname: 'Babloo',
      location: 'Varanasi',
      photoUrl: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=400&q=80',
      favoriteSharedMemory: 'Childhood boat rides across River Ganga',
      phoneNumber: '+91 94152 44321'
    },
    {
      id: 'fam-4',
      name: 'Late Gayatri Devi',
      relation: 'Beloved Wife',
      nickname: 'Gayatri ji',
      location: 'In loving memory (1950 - 2021)',
      photoUrl: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=80',
      favoriteSharedMemory: 'Evenings listening to All India Radio classical concerts',
      phoneNumber: ''
    }
  ],
  routine: [
    {
      id: 'rout-1',
      time: '06:30 AM',
      activity: 'Waking up, warm water with lemon, Tulsi watering in balcony',
      category: 'wake',
      contextualPrompt: 'Dada ji, how are the green Tulsi leaves looking today?'
    },
    {
      id: 'rout-2',
      time: '07:30 AM',
      activity: 'Morning ginger chai & newspaper reading on veranda',
      category: 'tea',
      contextualPrompt: 'Time for hot chai! Do you remember reading the Sunday edition back in 1980?'
    },
    {
      id: 'rout-3',
      time: '08:30 AM',
      activity: 'Light morning walk in community garden with neighbor Mr. Gupta',
      category: 'walk',
      contextualPrompt: 'How was the cool morning breeze during your garden walk?'
    },
    {
      id: 'rout-4',
      time: '01:00 PM',
      activity: 'Warm lunch (Khichdi or Roti with seasonal gourd subzi)',
      category: 'meal',
      contextualPrompt: 'Did you add a spoonful of homemade ghee to your lunch today?'
    },
    {
      id: 'rout-5',
      time: '04:30 PM',
      activity: 'Evening cardamom tea with roasted chana snack',
      category: 'tea',
      contextualPrompt: 'Dada ji, evening chai is ready! Which raga would you like in the background?'
    },
    {
      id: 'rout-6',
      time: '08:00 PM',
      activity: 'Light dinner and phone call with daughter Priya',
      category: 'meal',
      contextualPrompt: 'Did Priya call from Pune this evening? What was Aarav studying?'
    },
    {
      id: 'rout-7',
      time: '10:00 PM',
      activity: 'Warm turmeric milk and peaceful bedtime reading',
      category: 'sleep',
      contextualPrompt: 'Sleep well and peacefully, Dada ji. Tomorrow will be a sunny morning.'
    }
  ],
  fontSizePreference: 'large',
  highContrastMode: false,
  voiceSpeed: 0.95
};

export const INITIAL_CAREGIVER_PROFILE: CaregiverProfile = {
  id: 'caregiver-001',
  name: 'Ananya Baruah',
  relation: 'Daughter & Primary Caregiver',
  phoneNumber: '+91 98230 11234',
  emergencyContact: '+91 94152 44321',
  email: 'ananya.baruah@care.in',
  avatarUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=400&q=80',
  receiveEmergencyAlerts: true,
  receiveDailyReports: true,
  preferredContactMethod: 'whatsapp',
  notesForSneha: 'Deuta is happiest when addressed with respect as "Deuta". In the evening, ask gently about his morning tea and garden walk.',
  sessionDurationSeconds: 60
};

export const INITIAL_MEMORIES: MemoryItem[] = [
  {
    id: 'mem-1',
    type: 'person',
    title: 'Daughter Priya (Verma)',
    description: 'Lives in Pune, works as a software architect. Calls every evening at 8:00 PM.',
    tags: ['family', 'daughter', 'pune', 'phone'],
    timestamp: '2026-08-15',
    confidenceScore: 0.98,
    extractedVia: 'profile',
    associatedImageUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=400&q=80'
  },
  {
    id: 'mem-2',
    type: 'person',
    title: 'Grandson Aarav',
    description: 'Age 19, studies engineering in Pune. Loves playing carrom with Dada ji during holidays.',
    tags: ['grandson', 'carrom', 'college'],
    timestamp: '2026-08-18',
    confidenceScore: 0.95,
    extractedVia: 'voice_conversation',
    associatedImageUrl: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=400&q=80'
  },
  {
    id: 'mem-3',
    type: 'place',
    title: 'Dashashwamedh Ghat, Varanasi',
    description: 'Ancestral hometown riverbank where Deuta used to take peaceful evening boat rides with family.',
    tags: ['hometown', 'varanasi', 'ganga', 'nostalgia'],
    timestamp: '2026-08-20',
    confidenceScore: 0.99,
    extractedVia: 'profile'
  },
  {
    id: 'mem-4',
    type: 'food',
    title: 'Banarasi Tamatar Chaat & Moong Dal Halwa',
    description: 'Favorite festive treats made during winter family reunions.',
    tags: ['food', 'sweets', 'chaat', 'varanasi'],
    timestamp: '2026-08-25',
    confidenceScore: 0.92,
    extractedVia: 'voice_conversation'
  },
  {
    id: 'mem-5',
    type: 'music',
    title: 'Raga Bhairav & Miyan Ki Todi',
    description: 'Morning classical melodies Deuta listened to while preparing school lecture notes.',
    tags: ['classical', 'raga', 'bhimsen joshi', 'morning'],
    timestamp: '2026-08-28',
    confidenceScore: 0.96,
    extractedVia: 'caregiver'
  }
];

export const INITIAL_INDEPENDENT_REMINDERS: IndependentCareReminder[] = [
  {
    id: 'med-1',
    title: 'Amlodipine 5mg (Blood Pressure)',
    category: 'medication',
    scheduledTime: '08:00 AM',
    details: 'Take 1 tablet after light breakfast with half glass of water',
    isTaken: true,
    takenAt: '08:14 AM',
    strictlyIndependent: true
  },
  {
    id: 'med-2',
    title: 'Hydration - Warm Water Glass',
    category: 'hydration',
    scheduledTime: '11:00 AM',
    details: 'Mid-morning hydration to keep kidneys healthy',
    isTaken: true,
    takenAt: '11:05 AM',
    strictlyIndependent: true
  },
  {
    id: 'med-3',
    title: 'Calcium & Vitamin D3 Tablet',
    category: 'medication',
    scheduledTime: '02:00 PM',
    details: 'Post lunch bone-health supplement prescribed by Dr. Kulkarni',
    isTaken: false,
    strictlyIndependent: true
  },
  {
    id: 'med-4',
    title: 'Evening Eye Drops (Carboxymethylcellulose)',
    category: 'medication',
    scheduledTime: '07:00 PM',
    details: '1 drop in each eye for soothing dryness before reading',
    isTaken: false,
    strictlyIndependent: true
  }
];

export const INITIAL_CONTEXTUAL_INTERACTIONS: ContextualInteraction[] = [
  {
    id: 'ctx-1',
    title: 'Morning Garden Connection',
    timeContext: '07:00 AM',
    triggerEvent: 'Post-walk Tulsi Garden Observation',
    associatedMemoryTitle: 'Gardening & Tulsi plant care',
    promptQuestion: 'Dada ji, you watered the balcony plants! Which sacred plant did your mother always keep in the middle of the courtyard?',
    options: ['Tulsi (Holy Basil)', 'Rosemary bush', 'Marigold garland', 'Neem sapling'],
    correctAnswer: 'Tulsi (Holy Basil)',
    hasInteracted: true,
    patientAnswer: 'Tulsi (Holy Basil)'
  },
  {
    id: 'ctx-2',
    title: 'Afternoon Tea & Radio Melody',
    timeContext: '04:30 PM',
    triggerEvent: 'Evening Chai Time',
    associatedMemoryTitle: 'The Sunday Afternoon Radio',
    promptQuestion: 'It is 4:30 PM chai time! Which warm spice does your daughter Priya like to crush into your tea when she visits?',
    options: ['Fresh Ginger and Green Cardamom', 'Black Pepper and Cumin', 'Star Anise', 'Dried Fennel'],
    correctAnswer: 'Fresh Ginger and Green Cardamom',
    hasInteracted: false
  },
  {
    id: 'ctx-3',
    title: 'Family Evening Recollection',
    timeContext: '08:00 PM',
    triggerEvent: 'Daughter Priya Phone Call',
    associatedMemoryTitle: 'Daughter Priya (Verma)',
    promptQuestion: 'Priya will call soon from Pune! What city does your grandson Aarav currently go to college in?',
    options: ['Pune', 'Delhi', 'Chennai', 'Jaipur'],
    correctAnswer: 'Pune',
    hasInteracted: false
  }
];

