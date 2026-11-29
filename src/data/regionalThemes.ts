import { RegionalThemeConfig, RegionalThemeId } from '../types/regionalTheme';

// Custom lightweight SVG patterns embedded as clean data URIs
const PATTERNS = {
  // Assam Gamosa traditional red cross-stitch border & Muga golden diamond
  gamosa: `url("data:image/svg+xml,%3Csvg width='50' height='50' viewBox='0 0 50 50' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='%23DC2626' fill-opacity='0.09' fill-rule='evenodd'%3E%3Cpolygon points='25,5 45,25 25,45 5,25'/%3E%3Cpolygon points='25,12 38,25 25,38 12,25' fill='%23CA8A04' fill-opacity='0.12'/%3E%3Ccircle cx='25' cy='25' r='3' fill='%23DC2626'/%3E%3Ccircle cx='5' cy='1.5'/%3E%3Ccircle cx='45' cy='1.5'/%3E%3Ccircle cx='5' cy='45' r='1.5'/%3E%3Ccircle cx='45' cy='45' r='1.5'/%3E%3C/g%3E%3C/svg%3E")`,

  // Manipur Ras Leela sacred temple lotus & Phanek weave
  phanek: `url("data:image/svg+xml,%3Csvg width='48' height='48' viewBox='0 0 48 48' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='%239333EA' fill-opacity='0.08' fill-rule='evenodd'%3E%3Ccircle cx='24' cy='24' r='8'/%3E%3Cpath d='M24 0c4 7 4 10 0 15-4-5-4-8 0-15zm0 48c4-7 4-10 0-15-4 5-4 8 0 15zM0 24c7-4 10-4 15 0-5 4-8 4-15 0zm48 0c-7-4-10-4-15 0 5 4 8 4 15 0z'/%3E%3Ccircle cx='24' cy='24' r='3' fill='%23EAB308' fill-opacity='0.2'/%3E%3C/g%3E%3C/svg%3E")`,

  // Meghalaya Living Root Bridges & Pine Forest Mist
  meghalaya: `url("data:image/svg+xml,%3Csvg width='56' height='56' viewBox='0 0 56 56' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='%230D9488' fill-opacity='0.08' fill-rule='evenodd'%3E%3Cpath d='M0 28c14-14 28 14 56 0v4C28 46 14 18 0 32v-4zM28 0c14 14-14 28 0 56h4C18 28 46 14 32 0h-4z'/%3E%3Ccircle cx='28' cy='28' r='4' fill='%23047857' fill-opacity='0.12'/%3E%3C/g%3E%3C/svg%3E")`,

  // Mizoram Lush Blue Hills & Puan Weave Chevron
  puan: `url("data:image/svg+xml,%3Csvg width='40' height='40' viewBox='0 0 40 40' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='%230284C7' fill-opacity='0.08' fill-rule='evenodd'%3E%3Cpath d='M0 20L20 0l20 20-20 20L0 20zm20-12L8 20l12 12 12-12-12-12z'/%3E%3Ccircle cx='20' cy='20' r='2' fill='%23DC2626' fill-opacity='0.15'/%3E%3C/g%3E%3C/svg%3E")`,

  // Nagaland Hornbill & Warrior Heritage Shawl Stripes
  naga: `url("data:image/svg+xml,%3Csvg width='52' height='52' viewBox='0 0 52 52' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='%23B91C1C' fill-opacity='0.09' fill-rule='evenodd'%3E%3Crect x='0' y='10' width='52' height='4'/%3E%3Crect x='0' y='38' width='52' height='4'/%3E%3Cpolygon points='26,18 36,34 16,34'/%3E%3Ccircle cx='26' cy='26' r='3' fill='%231F2937' fill-opacity='0.15'/%3E%3C/g%3E%3C/svg%3E")`,

  // Sikkim & Eastern Himalayas Buddhist Auspicious Endless Knot
  sikkim: `url("data:image/svg+xml,%3Csvg width='48' height='48' viewBox='0 0 48 48' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='%23D97706' fill-opacity='0.09' fill-rule='evenodd'%3E%3Ccircle cx='24' cy='24' r='10'/%3E%3Ccircle cx='24' cy='24' r='6' fill='%23FFFFFF' fill-opacity='0.5'/%3E%3Cpolygon points='24,4 44,24 24,44 4,24' stroke='%23B45309' stroke-width='2' stroke-opacity='0.1' fill='none'/%3E%3C/g%3E%3C/svg%3E")`,

  // Sacred South Indian Kolam / Muggu geometric rice-flour pattern
  kolam: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='%23B45309' fill-opacity='0.08' fill-rule='evenodd'%3E%3Cpath d='M30 30L15 15l15-15 15 15-15 15zm0 0l15 15-15 15-15-15 15-15zM0 30l15-15L0 0v30zm60 0l-15-15 15-15v30zM0 60l15-15-15-15v30zm60 0l-15-15 15-15v30z'/%3E%3Ccircle cx='30' cy='30' r='3'/%3E%3Ccircle cx='15' cy='15' r='2'/%3E%3Ccircle cx='45' cy='15' r='2'/%3E%3Ccircle cx='15' cy='45' r='2'/%3E%3Ccircle cx='45' cy='45' r='2'/%3E%3C/g%3E%3C/svg%3E")`,

  // Lotus Sacred Dravidian Gopuram Kolam
  lotusKolam: `url("data:image/svg+xml,%3Csvg width='50' height='50' viewBox='0 0 50 50' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='%239F1239' fill-opacity='0.07' fill-rule='evenodd'%3E%3Ccircle cx='25' cy='25' r='6'/%3E%3Cpath d='M25 0c5 8 5 12 0 17-5-5-5-9 0-17zm0 50c5-8 5-12 0-17-5 5-5 9 0 17zM0 25c8-5 12-5 17 0-5 5-9 5-17 0zm50 0c-8-5-12-5-17 0 5 5 9 5 17 0z'/%3E%3C/g%3E%3C/svg%3E")`,

  // North Indian Royal Jaali latticework filigree
  jaali: `url("data:image/svg+xml,%3Csvg width='48' height='48' viewBox='0 0 48 48' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='%23C2410C' fill-opacity='0.07' fill-rule='evenodd'%3E%3Cpath d='M24 0l12 12-12 12L12 12 24 0zm0 24l12 12-12 12-12-12 12-12zM0 24l12-12L0 0v24zm48 0l-12-12 12-12v24zM0 48l12-12L0 24v24zm48 0l-12-12 12-12v24z'/%3E%3C/g%3E%3C/svg%3E")`,

  // Bengali Sacred Alpona floral swirls
  alpona: `url("data:image/svg+xml,%3Csvg width='64' height='64' viewBox='0 0 64 64' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='%23B91C1C' fill-opacity='0.07' fill-rule='evenodd'%3E%3Cpath d='M32 0A32 32 0 0 1 64 32a32 32 0 0 1-32 32A32 32 0 0 1 0 32 32 32 0 0 1 32 0zm0 8a24 24 0 1 0 0 48 24 24 0 0 0 0-48zm0 8a16 16 0 1 1 0 32 16 16 0 0 1 0-32z'/%3E%3Ccircle cx='32' cy='32' r='4'/%3E%3C/g%3E%3C/svg%3E")`,

  // Karnataka Hoysala & Mysore Sandalwood floral diamond
  hoysala: `url("data:image/svg+xml,%3Csvg width='56' height='56' viewBox='0 0 56 56' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='%23854D0E' fill-opacity='0.08' fill-rule='evenodd'%3E%3Cpolygon points='28,4 52,28 28,52 4,28'/%3E%3Cpolygon points='28,14 42,28 28,42 14,28' fill='%23FFFFFF' fill-opacity='0.4'/%3E%3Ccircle cx='28' cy='28' r='3'/%3E%3C/g%3E%3C/svg%3E")`,

  // Kerala Kasavu gold weave border line motif
  kasavu: `url("data:image/svg+xml,%3Csvg width='40' height='40' viewBox='0 0 40 40' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='%2315803D' fill-opacity='0.06' fill-rule='evenodd'%3E%3Cpath d='M0 20h40v2H0zm0 10h40v1H0zM20 0v40h2V0zm10 0v40h1V0z'/%3E%3Ccircle cx='10' cy='10' r='3' fill='%23CA8A04' fill-opacity='0.15'/%3E%3Ccircle cx='30' cy='30' r='3' fill='%23CA8A04' fill-opacity='0.15'/%3E%3C/g%3E%3C/svg%3E")`,

  // Maharashtra Warli tribal folklore geometry
  warli: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='%237E22CE' fill-opacity='0.07' fill-rule='evenodd'%3E%3Cpolygon points='30,15 22,30 38,30'/%3E%3Cpolygon points='30,45 22,30 38,30'/%3E%3Ccircle cx='30' cy='10' r='4'/%3E%3Cline x1='15' y1='22' x2='45' y2='38' stroke='%237E22CE' stroke-width='2' stroke-opacity='0.07'/%3E%3C/g%3E%3C/svg%3E")`,

  // Gujarat Bandhani tie-dye circular cluster
  bandhani: `url("data:image/svg+xml,%3Csvg width='44' height='44' viewBox='0 0 44 44' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='%23DC2626' fill-opacity='0.08' fill-rule='evenodd'%3E%3Ccircle cx='22' cy='22' r='4'/%3E%3Ccircle cx='12' cy='12' r='2'/%3E%3Ccircle cx='32' cy='12' r='2'/%3E%3Ccircle cx='12' cy='32' r='2'/%3E%3Ccircle cx='32' cy='32' r='2'/%3E%3Ccircle cx='22' cy='6' r='1.5'/%3E%3Ccircle cx='22' cy='38' r='1.5'/%3E%3Ccircle cx='6' cy='22' r='1.5'/%3E%3Ccircle cx='38' cy='22' r='1.5'/%3E%3C/g%3E%3C/svg%3E")`,

  // English Countryside & Rose lattice
  english: `url("data:image/svg+xml,%3Csvg width='48' height='48' viewBox='0 0 48 48' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='%2315803D' fill-opacity='0.08' fill-rule='evenodd'%3E%3Ccircle cx='24' cy='24' r='8'/%3E%3Ccircle cx='24' cy='24' r='14' stroke='%23059669' stroke-width='1.5' stroke-opacity='0.12' fill='none'/%3E%3Cpath d='M24 6c3 5 5 8 0 12-5-4-3-7 0-12zm0 36c3-5 5-8 0-12-5 4-3 7 0 12zM6 24c5-3 8-5 12 0-4 5-7 3-12 0zm36 0c-5-3-8-5-12 0 4 5 7 3 12 0z'/%3E%3Ccircle cx='24' cy='24' r='3' fill='%23CA8A04' fill-opacity='0.18'/%3E%3C/g%3E%3C/svg%3E")`
};

export const REGIONAL_THEMES: Record<RegionalThemeId, RegionalThemeConfig> = {
  // === NORTH EASTERN THEMES (PRIMARY FOCUS) ===
  assam: {
    id: 'assam',
    name: 'Assam Muga & Gamosa',
    nativeName: 'অসমীয়া ঐতিহ্য (Assam)',
    stateLabel: 'Assam & Brahmaputra Valley',
    culturalMotif: 'Muga Golden Silk & Red Gamosa Weave',
    description: 'Auspicious red-and-white Gamosa cross-stitch, shimmering golden Muga silk, and Bihu warmth.',
    primaryColor: '#B91C1C', // Red Gamosa Vermilion
    primaryDark: '#991B1B',
    accentColor: '#D97706', // Golden Muga Silk
    bgGradient: 'from-[#FFFBEB] via-[#FEF2F2] to-[#FEE2E2]/30',
    cardBg: '#FFFFFF',
    patternSvg: PATTERNS.gamosa,
    voiceKeywords: ['assam', 'assamese', 'gamosa', 'muga', 'bihu', 'guwahati', 'brahmaputra', 'deuta', 'koka', 'dance'],
    greetingSuffix: 'Deuta / Koka',
    musicVibe: 'Bihu Dhol, Pepa & Dr. Bhupen Hazarika Melodies'
  },
  manipur: {
    id: 'manipur',
    name: 'Manipur Jewel of East',
    nativeName: 'মণিপুৰী ঐতিহ্য (Manipur)',
    stateLabel: 'Manipur & Loktak Lake',
    culturalMotif: 'Ras Leela Silk & Lotus Geometry',
    description: 'Royal temple purple and gold, embroidered Phanek borders, and serene Loktak reflections.',
    primaryColor: '#7E22CE', // Royal Ras Leela Purple
    primaryDark: '#581C87',
    accentColor: '#EAB308', // Temple Gold
    bgGradient: 'from-[#FAF5FF] via-[#F3E8FF] to-[#E9D5FF]/30',
    cardBg: '#FFFFFF',
    patternSvg: PATTERNS.phanek,
    voiceKeywords: ['manipur', 'manipuri', 'meitei', 'imphal', 'loktak', 'phanek', 'ipa', 'pabung'],
    greetingSuffix: 'Ipa / Pabung',
    musicVibe: 'Pena ancient string melody & Ras Leela drums'
  },
  meghalaya: {
    id: 'meghalaya',
    name: 'Meghalaya Abode of Clouds',
    nativeName: 'Meghalaya & Khasi Hills',
    stateLabel: 'Meghalaya, Shillong & Cherrapunji',
    culturalMotif: 'Living Root Bridges & Pine Mist',
    description: 'Serene rainforest emerald, morning pine mist, and ancestral sacred grove harmony.',
    primaryColor: '#0D9488', // Pine Forest Teal
    primaryDark: '#0F766E',
    accentColor: '#059669', // Emerald Moss
    bgGradient: 'from-[#F0FDFA] via-[#CCFBF1] to-[#99F6E4]/30',
    cardBg: '#FFFFFF',
    patternSvg: PATTERNS.meghalaya,
    voiceKeywords: ['meghalaya', 'khasi', 'shillong', 'garo', 'jaintia', 'cherrapunji', 'bah'],
    greetingSuffix: 'Bah / Pa',
    musicVibe: 'Duitara folk lute & gentle monsoon rainfall'
  },
  mizoram: {
    id: 'mizoram',
    name: 'Mizoram Lush Blue Hills',
    nativeName: 'Mizo Chhûngkua (Mizoram)',
    stateLabel: 'Mizoram & Aizawl Hills',
    culturalMotif: 'Puan Handloom Chevron Weave',
    description: 'Geometric black, red, and sky blue handloom Puan weaves reflecting peaceful mist-laden hills.',
    primaryColor: '#0369A1', // Sky Blue Ridge
    primaryDark: '#075985',
    accentColor: '#DC2626', // Puan Red Stripe
    bgGradient: 'from-[#F0F9FF] via-[#E0F2FE] to-[#BAE6FD]/30',
    cardBg: '#FFFFFF',
    patternSvg: PATTERNS.puan,
    voiceKeywords: ['mizoram', 'mizo', 'aizawl', 'puan', 'ka pu', 'pu'],
    greetingSuffix: 'Ka Pu',
    musicVibe: 'Khuang drum beats & Cheraw bamboo dance rhythm'
  },
  nagaland: {
    id: 'nagaland',
    name: 'Nagaland Warrior Heritage',
    nativeName: 'Naga Heritage (Nagaland)',
    stateLabel: 'Nagaland & Kohima Hills',
    culturalMotif: 'Heritage Hornbill & Shawl Weave',
    description: 'Bold warrior crimson, deep charcoal, and sacred Hornbill motifs representing honour and wisdom.',
    primaryColor: '#991B1B', // Warrior Crimson
    primaryDark: '#7F1D1D',
    accentColor: '#F59E0B', // Amber Hornbill Gold
    bgGradient: 'from-[#FEF2F2] via-[#FEE2E2] to-[#FECACA]/30',
    cardBg: '#FFFFFF',
    patternSvg: PATTERNS.naga,
    voiceKeywords: ['nagaland', 'naga', 'kohima', 'hornbill', 'dimapur', 'ao', 'angami'],
    greetingSuffix: 'Apu / Grandpa',
    musicVibe: 'Traditional Naga log drums & choral chants'
  },
  sikkim: {
    id: 'sikkim',
    name: 'Sikkim Kanchenjunga Gold',
    nativeName: 'सिक्किम हिमालय (Sikkim)',
    stateLabel: 'Sikkim & Eastern Himalayas',
    culturalMotif: 'Buddhist Auspicious Knot & Snow Peaks',
    description: 'Himalayan prayer flag radiance, sacred lotus knot, and Kanchenjunga dawn tranquility.',
    primaryColor: '#B45309', // Tibetan Monastery Ochre
    primaryDark: '#92400E',
    accentColor: '#CA8A04', // Auspicious Brass
    bgGradient: 'from-[#FFFBEB] via-[#FEF3C7] to-[#FDE68A]/30',
    cardBg: '#FFFFFF',
    patternSvg: PATTERNS.sikkim,
    voiceKeywords: ['sikkim', 'gangtok', 'kanchenjunga', 'nepali', 'buddhist', 'buwa', 'baje'],
    greetingSuffix: 'Buwa / Baje',
    musicVibe: 'Monastery singing bowls & Bansuri flute'
  },

  // === OTHER PAN-INDIAN REGIONAL THEMES ===
  telugu: {
    id: 'telugu',
    name: 'Telugu Heritage',
    nativeName: 'తెలుగు సంస్కృతి',
    stateLabel: 'Andhra & Telangana',
    culturalMotif: 'Lepakshi Silk & Muggu (Kolam)',
    description: 'Auspicious turmeric gold, temple terracotta, and traditional Pochampally motifs.',
    primaryColor: '#92400E',
    primaryDark: '#78350F',
    accentColor: '#B45309',
    bgGradient: 'from-[#FFFBEB] via-[#FEF3C7] to-[#FDE68A]/30',
    cardBg: '#FFFFFF',
    patternSvg: PATTERNS.kolam,
    voiceKeywords: ['telugu', 'andhra', 'telangana', 'lepakshi', 'muggu', 'pochampally'],
    greetingSuffix: 'Taata garu',
    musicVibe: 'Annamacharya Sankeerthana & Nadaswaram'
  },
  tamil: {
    id: 'tamil',
    name: 'Tamil Dravidian',
    nativeName: 'தமிழ் பாரம்பரியம்',
    stateLabel: 'Tamil Nadu',
    culturalMotif: 'Kanjeevaram Maroon & Lotus Gopuram',
    description: 'Royal maroon silk, temple gopuram gold, and sacred lotus kolam symmetry.',
    primaryColor: '#831843',
    primaryDark: '#500724',
    accentColor: '#EA580C',
    bgGradient: 'from-[#FDF2F8] via-[#FCE7F3] to-[#FBCFE8]/30',
    cardBg: '#FFFFFF',
    patternSvg: PATTERNS.lotusKolam,
    voiceKeywords: ['tamil', 'chennai', 'kanjeevaram', 'madurai', 'thatha'],
    greetingSuffix: 'Thatha',
    musicVibe: 'Carnatic Veena & Temple Bells'
  },
  hindi: {
    id: 'hindi',
    name: 'North Indian Royal & Sacred Ghats',
    nativeName: 'भारतीय राजसी धरोहर (Hindi)',
    stateLabel: 'Varanasi, Uttar Pradesh, Rajasthan',
    culturalMotif: 'Sacred Ganga Ghat Aarti & Marigold Jaali',
    description: 'Glowing golden temple diyas, peaceful Ganga sunset reflections, and palace jaali latticework.',
    primaryColor: '#C2410C',
    primaryDark: '#9A3412',
    accentColor: '#F59E0B',
    bgGradient: 'from-[#FFF7ED] via-[#FFEDD5] to-[#FED7AA]/30',
    cardBg: '#FFFFFF',
    patternSvg: PATTERNS.jaali,
    voiceKeywords: ['hindi', 'north', 'rajasthan', 'varanasi', 'marigold', 'dada ji', 'brij'],
    greetingSuffix: 'Dada ji',
    musicVibe: 'Bansuri flute, Temple Bells & Evening Aarti'
  },
  bengali: {
    id: 'bengali',
    name: 'Shonar Bangla',
    nativeName: 'সোনার বাংলা',
    stateLabel: 'West Bengal',
    culturalMotif: 'Terracotta Temple & Alpona Swirls',
    description: 'Bishnupur terracotta red, sacred white rice alpona, and warm brass glow.',
    primaryColor: '#991B1B',
    primaryDark: '#7F1D1D',
    accentColor: '#D97706',
    bgGradient: 'from-[#FEF2F2] via-[#FEE2E2] to-[#FECACA]/30',
    cardBg: '#FFFFFF',
    patternSvg: PATTERNS.alpona,
    voiceKeywords: ['bengali', 'bangla', 'kolkata', 'alpona', 'dadu', 'shonar'],
    greetingSuffix: 'Dadu',
    musicVibe: 'Rabindra Sangeet & Baul Ektara'
  },
  kannada: {
    id: 'kannada',
    name: 'Mysore Sandal',
    nativeName: 'ಕರ್ನಾಟಕ ಸಿರಿ',
    stateLabel: 'Karnataka',
    culturalMotif: 'Mysore Palace Gold & Hoysala Carvings',
    description: 'Aromatic Mysore sandalwood, palace gold luster, and Hoysala stone geometries.',
    primaryColor: '#854D0E',
    primaryDark: '#713F12',
    accentColor: '#CA8A04',
    bgGradient: 'from-[#FEFCE8] via-[#FEF9C3] to-[#FEF08A]/30',
    cardBg: '#FFFFFF',
    patternSvg: PATTERNS.hoysala,
    voiceKeywords: ['kannada', 'mysore', 'karnataka', 'bengaluru', 'ajja'],
    greetingSuffix: 'Ajja',
    musicVibe: 'Mysore Durbar Violin & Sandalwood serenity'
  },
  malayalam: {
    id: 'malayalam',
    name: 'Kasavu & Monsoon',
    nativeName: 'കേരള ഹരിതാഭം',
    stateLabel: 'Kerala',
    culturalMotif: 'Kasavu Gold Border & Palm Green',
    description: 'Pure Kasavu cream with woven gold border, coconut palm emerald, and backwater mist.',
    primaryColor: '#166534',
    primaryDark: '#14532D',
    accentColor: '#CA8A04',
    bgGradient: 'from-[#F0FDF4] via-[#DCFCE7] to-[#BBF7D0]/30',
    cardBg: '#FFFFFF',
    patternSvg: PATTERNS.kasavu,
    voiceKeywords: ['malayalam', 'kerala', 'kasavu', 'monsoon', 'valiyappachan', 'muthassan'],
    greetingSuffix: 'Muthassan',
    musicVibe: 'Sopana Sangeetham & Backwater ripples'
  },
  marathi: {
    id: 'marathi',
    name: 'Paithani & Warli',
    nativeName: 'महाराष्ट्रीयन संस्कृती',
    stateLabel: 'Maharashtra',
    culturalMotif: 'Paithani Peacock & Warli Folk Art',
    description: 'Royal Paithani magenta, Warli tribal storytelling, and warm Pandharpur ochre.',
    primaryColor: '#7E22CE',
    primaryDark: '#581C87',
    accentColor: '#EA580C',
    bgGradient: 'from-[#FAF5FF] via-[#F3E8FF] to-[#E9D5FF]/30',
    cardBg: '#FFFFFF',
    patternSvg: PATTERNS.warli,
    voiceKeywords: ['marathi', 'maharashtra', 'paithani', 'warli', 'aaba', 'ajoba'],
    greetingSuffix: 'Ajoba',
    musicVibe: 'Sant Tukaram Abhang & Shehnai'
  },
  gujarati: {
    id: 'gujarati',
    name: 'Bandhani & Patola',
    nativeName: 'ગરવી ગુજરાત',
    stateLabel: 'Gujarat',
    culturalMotif: 'Bandhani Dots & Kutch Mirrorwork',
    description: 'Auspicious festive Kumkum, radiant Patola silk saffron, and intricate Bandhani tie-dye.',
    primaryColor: '#BE123C',
    primaryDark: '#9F1239',
    accentColor: '#EAB308',
    bgGradient: 'from-[#FFF1F2] via-[#FFE4E6] to-[#FECDD3]/30',
    cardBg: '#FFFFFF',
    patternSvg: PATTERNS.bandhani,
    voiceKeywords: ['gujarati', 'gujarat', 'bandhani', 'patola', 'dada'],
    greetingSuffix: 'Dada',
    musicVibe: 'Raas Garba & Festive flute'
  },
  english: {
    id: 'english',
    name: 'English Countryside & Heritage',
    nativeName: 'English Countryside',
    stateLabel: 'English & Global Heritage',
    culturalMotif: 'Emerald Meadows & Golden Sunbeams',
    description: 'Serene English countryside rolling meadows, morning sunbeams shining through historic oak trees, and calm rural peace.',
    primaryColor: '#166534', // English Garden Green
    primaryDark: '#14532D',
    accentColor: '#CA8A04', // Sunbeam Gold
    bgGradient: 'from-[#F0FDF4] via-[#DCFCE7] to-[#BBF7D0]/30',
    cardBg: '#FFFFFF',
    patternSvg: PATTERNS.english,
    voiceKeywords: ['english', 'countryside', 'britain', 'meadow', 'grandpa'],
    greetingSuffix: 'Grandpa / Sir',
    musicVibe: 'Acoustic guitar & morning birdsong'
  }
};

export const DEFAULT_THEME_ID: RegionalThemeId = 'assam';
