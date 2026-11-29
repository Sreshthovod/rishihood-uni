import React from 'react';
import { RegionalThemeId } from '../../../types/regionalTheme';
import { TimeOfDay } from '../../../domain/timeOfDay';
import {
  Bhunga, Birds, Boat, Camel, Charminar, Clouds, Cottage, Diyas, Fort, Ghats, Gopuram, Hill, Hornbill, Houseboat, Hut, Mist, Morung,
  PalaceDomes, Palm, Phumdis, Pine, PrayerFlags, ridge, RoundTree, Rows, Shikhara, Snowpeaks, StiltHouse, Stupa, Water, Waterfall
} from './sceneParts';

/**
 * One illustrated, gently moving wallpaper per region. These are simple silhouettes, not exact
 * drawings of real places; people from each region should review them.
 *   landscape: drawn over the sky and dimmed at night;
 *   lights: drawn on top (lamps that glow at night).
 */
export interface RegionalScene {
  title: string;
  sunX?: number;
  landscape: (tod: TimeOfDay) => React.ReactNode;
  lights?: (tod: TimeOfDay) => React.ReactNode;
}

export const REGIONAL_SCENES: Record<RegionalThemeId, RegionalScene> = {
  assam: {
    title: 'Tea-garden hills by the Brahmaputra with a country boat',
    landscape: tod => (
      <>
        <Clouds tod={tod} />
        <Hill d={ridge(470, 50, 3, 0.4)} fill="#6C8F86" />
        <Hill d={ridge(540, 60, 2.2, 1.6)} fill="#3F7A4A" />
        <Rows y={560} n={6} gap={26} c="#2E5E36" />
        <Water y={650} top="#7DA9B8" bottom="#4E7F92" />
        <Boat x={560} y={735} s={1.1} sail="#F2E3C2" />
        <Birds y={250} />
        <Hill d={ridge(860, 25, 4, 0.2)} fill="#2E5E36" />
        <Palm x={1420} y={870} s={1} />
      </>
    )
  },
  manipur: {
    title: 'Loktak lake with floating round islands (phumdis) and hills',
    landscape: tod => (
      <>
        <Clouds tod={tod} />
        <Hill d={ridge(480, 60, 2.6, 2.1)} fill="#6F7FA3" />
        <Hill d={ridge(560, 40, 3.4, 0.8)} fill="#4D6B5A" />
        <Water y={600} top="#8FB3C9" bottom="#5D86A0" />
        <Phumdis y={660} />
        <Phumdis y={780} />
        <Boat x={980} y={720} s={0.9} />
        <Birds y={300} n={5} />
      </>
    )
  },
  meghalaya: {
    title: 'Waterfall from a forest cliff, pine trees and rolling mist',
    landscape: tod => (
      <>
        <Clouds tod={tod} fill={tod === 'day' ? '#EEF3F3' : undefined} />
        <Hill d={ridge(430, 70, 2, 0.2)} fill="#5F7F7A" />
        <path d="M540,900 L560,520 L585,430 L620,372 L700,352 L790,348 L860,362 L905,410 L925,500 L960,900Z" fill="#3E5F4F" />
        <path d="M600,900 L615,560 L640,470 L668,420 L700,404 L700,900Z" fill="#33524A" />
        <path d="M860,362 L905,410 L925,500 L960,900 L880,900 L870,520 Z" fill="#35574B" />
        <Waterfall x={750} top={360} bottom={720} w={80} />
        <Mist y={520} />
        <Hill d={ridge(720, 40, 3, 1.4)} fill="#2C5245" />
        {[160, 300, 1080, 1250, 1420].map((x, i) => <Pine key={x} x={x} y={760 + (i % 2) * 40} s={1.1 + (i % 3) * 0.2} />)}
        <Mist y={820} opacity={0.5} />
      </>
    )
  },
  mizoram: {
    title: 'Layered blue hills with stilt houses on the slopes',
    landscape: tod => (
      <>
        <Clouds tod={tod} />
        <Hill d={ridge(420, 40, 2.2, 0.6)} fill="#9DB4D4" />
        <Hill d={ridge(500, 50, 2.8, 1.9)} fill="#7593BE" />
        <Mist y={540} opacity={0.5} />
        <Hill d={ridge(600, 60, 2, 2.7)} fill="#4F72A3" />
        <Hill d={ridge(720, 50, 2.6, 0.3)} fill="#2F5480" />
        <StiltHouse x={380} y={700} s={1} />
        <StiltHouse x={520} y={690} s={0.8} />
        <StiltHouse x={1180} y={720} s={1.1} />
        <Birds y={280} />
      </>
    )
  },
  nagaland: {
    title: 'Hornbill flying over green hills and a thatched morung',
    landscape: tod => (
      <>
        <Clouds tod={tod} />
        <Hill d={ridge(470, 70, 2.4, 1.2)} fill="#6D8070" />
        <Hill d={ridge(580, 60, 3, 0.4)} fill="#4A6A4C" />
        <Hornbill y={260} />
        <Hill d={ridge(760, 40, 2.2, 2.2)} fill="#355338" />
        <Morung x={1100} y={780} s={1.2} />
        {[220, 360, 1400].map(x => <Pine key={x} x={x} y={800} s={1.2} c="#24402A" />)}
      </>
    )
  },
  sikkim: {
    title: 'Snow peaks of Kanchenjunga, prayer flags and a small stupa',
    sunX: 360,
    landscape: tod => (
      <>
        <Clouds tod={tod} top={60} />
        <Snowpeaks base={620} />
        <Mist y={600} opacity={0.6} />
        <Hill d={ridge(700, 50, 2.4, 1.1)} fill="#5F7A5A" />
        <Stupa x={1150} y={720} s={1.2} />
        <PrayerFlags x1={180} y1={640} x2={760} y2={620} />
        <Hill d={ridge(840, 30, 3, 0.5)} fill="#3F5A3E" />
      </>
    )
  },
  telugu: {
    title: 'Charminar beside green paddy fields and palm trees',
    landscape: tod => (
      <>
        <Clouds tod={tod} />
        <Hill d={ridge(560, 30, 2, 0.8)} fill="#A3B57A" />
        <Charminar x={1060} y={640} s={1.15} />
        <Rows y={680} n={8} gap={26} c="#5E8A3A" opacity={0.6} />
        <rect x={0} y={660} width={1600} height={240} fill="#7FA650" opacity={0.55} />
        <Palm x={260} y={860} s={1.1} />
        <Palm x={420} y={840} s={0.85} />
        <Birds y={300} />
      </>
    )
  },
  tamil: {
    title: 'Temple gopuram by the sea shore with coconut palms',
    sunX: 300,
    landscape: tod => (
      <>
        <Clouds tod={tod} />
        <Water y={560} top="#5B9CC4" bottom="#3E7AA6" />
        <path d="M0,700 Q500,640 1000,690 T1600,660 L1600,900 L0,900Z" fill="#E7CF9E" />
        <Gopuram x={1120} y={710} s={1.25} />
        <Palm x={240} y={880} s={1.2} />
        <Palm x={430} y={860} s={0.9} />
        <Palm x={1450} y={880} s={1} />
        <Boat x={620} y={620} s={0.8} />
      </>
    )
  },
  hindi: {
    title: 'River ghats with steps, a temple spire and floating lamps',
    landscape: tod => (
      <>
        <Clouds tod={tod} />
        <Shikhara x={420} y={470} s={1.1} />
        <rect x={0} y={470} width={1600} height={60} fill="#B88A5A" />
        {[[640, 110, 70], [770, 130, 100], [920, 100, 60], [1040, 150, 120], [1210, 120, 80], [1350, 140, 95]].map(([x, w, h]) => (
          <g key={x}>
            <rect x={x} y={470 - h} width={w} height={h} fill="#C99A68" />
            <rect x={x - 4} y={470 - h - 8} width={w + 8} height={8} fill="#B5824F" />
            {Array.from({ length: Math.floor(w / 36) }, (_, i) => (
              <path key={i} d={`M${x + 14 + i * 36},${470 - 14} v-26 q10,-14 20,0 v26z`} fill="#8A5E36" />
            ))}
          </g>
        ))}
        <Ghats x={0} y={530} w={1600} />
        <Water y={630} top="#C69C6D" bottom="#7C6A5A" />
        <Boat x={900} y={720} s={1} />
        <Birds y={250} />
      </>
    ),
    lights: () => <Diyas y={700} />
  },
  bengali: {
    title: 'A river with a sail boat (nouka), village huts and palms',
    landscape: tod => (
      <>
        <Clouds tod={tod} />
        <Hill d={ridge(570, 20, 2, 1.2)} fill="#7E9D5A" />
        <Hut x={300} y={600} s={1} />
        <Hut x={460} y={610} s={0.8} wall="#D8B48A" />
        <Palm x={620} y={610} s={0.8} />
        <Water y={620} top="#86ADBF" bottom="#557F96" />
        <Boat x={1040} y={740} s={1.3} sail="#E9D8B4" />
        <Birds y={280} />
      </>
    )
  },
  kannada: {
    title: 'Mysore palace domes among trees',
    landscape: tod => (
      <>
        <Clouds tod={tod} />
        <Hill d={ridge(560, 30, 2, 0.3)} fill="#8DA06A" />
        <PalaceDomes x={800} y={640} s={1.2} />
        <rect x={0} y={640} width={1600} height={260} fill="#6E8A4A" />
        <RoundTree x={240} y={720} s={1.3} />
        <RoundTree x={1360} y={730} s={1.2} c="#3F6B3A" />
        <Birds y={260} />
      </>
    )
  },
  malayalam: {
    title: 'Kerala backwaters with a houseboat and coconut palms',
    landscape: tod => (
      <>
        <Clouds tod={tod} />
        <path d="M0,560 Q400,520 800,560 T1600,550 L1600,620 L0,620Z" fill="#3E7B45" />
        <Water y={600} top="#6FA79B" bottom="#3E7F74" />
        <Houseboat x={820} y={720} s={1.2} />
        {[90, 230, 1330, 1480].map((x, i) => <Palm key={x} x={x} y={640 + (i % 2) * 20} s={0.9 + (i % 2) * 0.2} />)}
        <Palm x={1500} y={890} s={1.3} />
        <Birds y={300} />
      </>
    )
  },
  marathi: {
    title: 'Sahyadri hills with a fort outline under monsoon clouds',
    landscape: tod => (
      <>
        <Clouds tod={tod} n={8} speed={120} fill={tod === 'day' ? '#E2E8F0' : undefined} />
        <path d="M-50,900 L-50,520 L300,500 L420,420 L760,410 L860,470 L1200,450 L1350,520 L1650,540 L1650,900Z" fill="#6C7F6A" />
        <Fort x={590} y={420} s={0.8} c="#55634F" />
        <Hill d={ridge(660, 50, 2.6, 1.3)} fill="#4F6A45" />
        <Waterfall x={1220} top={470} bottom={640} w={28} />
        <Hill d={ridge(820, 30, 3, 0.2)} fill="#3B5434" />
      </>
    )
  },
  gujarati: {
    title: 'White salt desert of Kutch with round bhunga huts and a camel',
    landscape: tod => (
      <>
        <Clouds tod={tod} n={3} />
        <Hill d={ridge(580, 15, 2, 0.4)} fill="#D9C7A6" />
        <rect x={0} y={600} width={1600} height={300} fill="#F3EEE4" />
        <path d="M0,700 L1600,640 M0,800 L1600,720 M200,900 L1600,800" stroke="#E2D9C8" strokeWidth={3} />
        <Bhunga x={280} y={640} s={1} />
        <Bhunga x={420} y={650} s={0.8} />
        <Camel x={1100} y={720} s={1.2} />
        <Birds y={280} n={3} />
      </>
    )
  },
  english: {
    title: 'Green meadows with an oak tree and a cottage',
    landscape: tod => (
      <>
        <Clouds tod={tod} />
        <Hill d={ridge(520, 40, 2, 0.6)} fill="#7FAF6A" />
        <Hill d={ridge(620, 50, 2.6, 2.2)} fill="#5E9A4E" />
        <Cottage x={1080} y={640} s={1} />
        <RoundTree x={360} y={720} s={1.6} c="#3E7A36" />
        <Hill d={ridge(800, 30, 3, 0.4)} fill="#4C8A40" />
        <Birds y={260} />
      </>
    )
  }
};
