import { RegionalThemeId } from '../types/regionalTheme';

/**
 * One real photograph per region (Wikimedia Commons, free licences). The files in
 * public/wallpapers are resized copies (1920 px wide, thumbnails 480 × 270); nothing else changed.
 * The licences ask for the photographer and licence to be shown, so the app shows a credit line.
 */
export interface RegionalWallpaper {
  /** What the photo shows, e.g. "Nohkalikai Falls, Cherrapunji". */
  place: string;
  photo: string;
  thumb: string;
  /** CSS object-position: keeps the landmark in view when the screen crops the photo. */
  focus: string;
  author: string;
  licence: string;
  licenceUrl: string;
  source: string;
  /** The app's accent colour, taken from the photo (darkened if needed so white text stays readable). */
  primaryColor: string;
  /** A lighter colour from the same photo. */
  accentColor: string;
}

/**
 * Colours picked from each photo's main colours (8-colour reduction with ImageMagick), so buttons,
 * tabs and panels match the picture behind them.
 */
const PHOTO_COLORS: Record<RegionalThemeId, [primary: string, accent: string]> = {
  assam: ['#3F7A28', '#93AB4E'], // tea bushes
  manipur: ['#3F6FA6', '#A7CAF1'], // lake and sky
  meghalaya: ['#56632F', '#9CA7A7'], // forested cliffs and mist
  mizoram: ['#4C6F9A', '#A8C7E8'], // blue hills and sky
  nagaland: ['#7B5B4A', '#BAC2D2'], // carved wood and stone of the gate
  sikkim: ['#1F4879', '#B9C6D9'], // Himalayan blue and snow
  telugu: ['#8A5F4E', '#AC8C73'], // Charminar's stone
  tamil: ['#8C5E35', '#CCA06C'], // temple sandstone
  hindi: ['#975C3D', '#CB9669'], // ghat sandstone
  bengali: ['#4F6F95', '#A3B5D4'], // river and sky around the bridge
  kannada: ['#3D62A8', '#9FB1D7'], // sky above the palace
  malayalam: ['#55703A', '#8FA36A'], // palms and backwater greens
  marathi: ['#6A5248', '#B4C8E0'], // basalt of the Gateway, sea sky
  gujarati: ['#A0502E', '#A8D5EE'], // red earth road, white desert sky
  english: ['#4E6B3A', '#93A35A'] // meadows and hedges
};

const wp = (id: RegionalThemeId, place: string, focus: string, author: string, licence: string, licenceUrl: string, source: string): RegionalWallpaper => ({
  place,
  photo: `/wallpapers/${id}.jpg`,
  thumb: `/wallpapers/thumbs/${id}.jpg`,
  focus,
  author,
  licence,
  licenceUrl,
  source,
  primaryColor: PHOTO_COLORS[id][0],
  accentColor: PHOTO_COLORS[id][1]
});

const BY_SA_3 = 'https://creativecommons.org/licenses/by-sa/3.0';
const BY_SA_4 = 'https://creativecommons.org/licenses/by-sa/4.0';
const COMMONS = 'https://commons.wikimedia.org/wiki/File:';

export const REGIONAL_WALLPAPERS: Record<RegionalThemeId, RegionalWallpaper> = {
  assam: wp('assam', 'Tea garden in Assam', 'center 60%', 'বিশ্বজিৎ বৈশ্য', 'CC BY-SA 4.0', BY_SA_4,
    `${COMMONS}Tea_Garden_(%E0%A6%9A%E0%A6%BE%E0%A6%B9_%E0%A6%AC%E0%A6%BE%E0%A6%97%E0%A6%BE%E0%A6%A8)_in_Assam.jpg`),
  manipur: wp('manipur', 'Loktak Lake, Manipur', 'center 45%', 'ch_15march', 'CC BY 2.0', 'https://creativecommons.org/licenses/by/2.0',
    `${COMMONS}Loktak_Lake_Manipur_08.jpg`),
  meghalaya: wp('meghalaya', 'Nohkalikai Falls, Cherrapunji', 'center 40%', 'Kunal Dalui', 'CC BY-SA 3.0', BY_SA_3,
    `${COMMONS}Nohkalikai_Falls_Cherrapunji.JPG`),
  mizoram: wp('mizoram', 'Aizawl on its hills, Mizoram', 'center 55%', 'RoguesLovesMX518', 'CC BY-SA 3.0', BY_SA_3,
    `${COMMONS}Aizwal,_Mizoram..JPG`),
  nagaland: wp('nagaland', 'Gate of the Naga Heritage Village, Kisama', 'center 35%', 'Ganesh Mohan T', 'CC BY-SA 4.0', BY_SA_4,
    `${COMMONS}Naga_Heritage_Village_04.jpg`),
  sikkim: wp('sikkim', 'Kanchenjunga from Pelling, Sikkim', 'center 35%', 'Santhosh.hugar', 'CC BY-SA 4.0', BY_SA_4,
    `${COMMONS}Kanchenjunga_Peak_as_viewed_from_Pelling,_Sikkim.jpg`),
  telugu: wp('telugu', 'Charminar, Hyderabad', 'center 35%', 'Santosh Kumar Velamala', 'CC BY-SA 4.0', BY_SA_4,
    `${COMMONS}The_Charminar_on_a_cloudy_day.jpg`),
  tamil: wp('tamil', 'Brihadeeswarar Temple, Thanjavur', 'center 40%', 'Bernard Gagnon', 'CC BY-SA 3.0', BY_SA_3,
    `${COMMONS}Brihadeeswarar_Temple_02.jpg`),
  hindi: wp('hindi', 'Ghats on the Ganga, Varanasi', 'center 45%', 'Marcin Białek', 'CC BY-SA 3.0', BY_SA_3,
    `${COMMONS}Varanasi_Munshi_Ghat3.jpg`),
  bengali: wp('bengali', 'Howrah Bridge, Kolkata', 'center 40%', 'rajaraman sundaram', 'CC BY 3.0', 'https://creativecommons.org/licenses/by/3.0',
    `${COMMONS}Cantilever_howrah_bridge%5E_kolkatta_-_panoramio.jpg`),
  kannada: wp('kannada', 'Mysore Palace', 'center 55%', 'Whistleraja', 'CC BY-SA 4.0', BY_SA_4,
    `${COMMONS}Mysore_Palace_-_Amba_Vilas_Palace.jpg`),
  malayalam: wp('malayalam', 'Houseboat on the Kerala backwaters', 'center 45%', 'RndmCrs', 'CC0', 'https://creativecommons.org/publicdomain/zero/1.0/',
    `${COMMONS}A_Houseboat_in_Backwaters_of_Kerala.jpg`),
  marathi: wp('marathi', 'Gateway of India, Mumbai', 'center 40%', 'Joe Ravi', 'CC BY-SA 3.0', BY_SA_3,
    `${COMMONS}Gateway_Of_India.jpg`),
  gujarati: wp('gujarati', 'White salt desert, Rann of Kutch', 'center 50%', 'Prof Ranga Sai', 'CC BY-SA 4.0', BY_SA_4,
    `${COMMONS}White_salt_desert_at_Rann_of_Kutch.jpg`),
  english: wp('english', 'Valley in the Cotswolds, England', 'center 50%', 'Kumweni', 'CC BY 2.0', 'https://creativecommons.org/licenses/by/2.0',
    `${COMMONS}Down_in_the_Valley,_Cotswolds,_Gloucestershire.jpg`)
};

/** "Photo: Mysore Palace · Whistleraja · CC BY-SA 4.0" */
export function wallpaperCredit(w: RegionalWallpaper): string {
  return `Photo: ${w.place} · ${w.author} · ${w.licence}`;
}
