export type RegionalThemeId = 
  | 'assam' // Assam Muga Silk & Gamosa (North East Focus)
  | 'manipur' // Manipur Ras Leela & Phanek (North East Focus)
  | 'meghalaya' // Meghalaya Living Root Bridges & Mist (North East Focus)
  | 'mizoram' // Mizoram Blue Hills & Puan Weave (North East Focus)
  | 'nagaland' // Nagaland Hornbill & Warrior Weave (North East Focus)
  | 'sikkim' // Sikkim Kanchenjunga & Buddhist Mandalas (North East Focus)
  | 'telugu'
  | 'tamil'
  | 'hindi'
  | 'bengali'
  | 'kannada'
  | 'malayalam'
  | 'marathi'
  | 'gujarati'
  | 'english';

export interface RegionalThemeConfig {
  id: RegionalThemeId;
  name: string;
  nativeName: string;
  stateLabel: string;
  culturalMotif: string; // e.g. "Lepakshi & Muggu (Kolam)"
  description: string;
  primaryColor: string;
  primaryDark: string;
  accentColor: string;
  bgGradient: string;
  cardBg: string;
  patternSvg: string; // inline SVG or data-uri for cultural backdrop pattern
  voiceKeywords: string[]; // voice triggers to switch to this theme
  greetingSuffix: string; // e.g. "Dada ji", "Taata", "Appa", "Thatha"
  musicVibe: string;
}
