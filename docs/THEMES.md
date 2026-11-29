# Regional themes and wallpapers

Choosing a region (header theme button, Caregiver Setup → 3. Homeland Cultural Theme, or by voice: "Assam theme") changes two things.

## 1. The wallpaper
Each of the 15 regions shows a real photograph of a well-known place in that region (`src/data/regionalWallpapers.ts`, drawn by `src/components/common/RegionalPhoto.tsx`). The photos come from Wikimedia Commons under free licences; the files in `public/wallpapers` are resized copies (1920 px wide, about 0.3–0.8 MB each, plus 480 × 270 thumbnails for the theme picker). Nothing else in the photos was changed.

| Region | Photo | Photographer | Licence |
|---|---|---|---|
| Assam | Tea garden in Assam | বিশ্বজিৎ বৈশ্য | CC BY-SA 4.0 |
| Manipur | Loktak Lake | ch_15march | CC BY 2.0 |
| Meghalaya | Nohkalikai Falls, Cherrapunji | Kunal Dalui | CC BY-SA 3.0 |
| Mizoram | Aizawl on its hills | RoguesLovesMX518 | CC BY-SA 3.0 |
| Nagaland | Gate of the Naga Heritage Village, Kisama | Ganesh Mohan T | CC BY-SA 4.0 |
| Sikkim | Kanchenjunga from Pelling | Santhosh.hugar | CC BY-SA 4.0 |
| Telugu | Charminar, Hyderabad | Santosh Kumar Velamala | CC BY-SA 4.0 |
| Tamil | Brihadeeswarar Temple, Thanjavur | Bernard Gagnon | CC BY-SA 3.0 |
| Hindi | Ghats on the Ganga, Varanasi | Marcin Białek | CC BY-SA 3.0 |
| Bengali | Howrah Bridge, Kolkata | rajaraman sundaram | CC BY 3.0 |
| Kannada | Mysore Palace | Whistleraja | CC BY-SA 4.0 |
| Malayalam | Houseboat on the Kerala backwaters | RndmCrs | CC0 |
| Marathi | Gateway of India, Mumbai | Joe Ravi | CC BY-SA 3.0 |
| Gujarati | White salt desert, Rann of Kutch | Prof Ranga Sai | CC BY-SA 4.0 |
| English | Valley in the Cotswolds | Kumweni | CC BY 2.0 |

The source page of each photo is in `regionalWallpapers.ts`.

- The photo is still (no movement). A new photo fades in when the region changes.
- It is dimmed a little in the patient's evening (17–18) and more at night (19–04), in their time zone.
- A small credit line (bottom right) names the place, photographer and licence and links to the photo's page; the licences require this credit.
- The control pill (caregiver screens, bottom left) shows the place name and can hide the wallpaper. High-contrast mode keeps its plain dark background, and memory-recall activities keep their dark screen.
- If a photo cannot load, the earlier drawn scene for that region (`src/components/common/scenes/`) is shown instead.
- Choosing another photo: replace `public/wallpapers/<region>.jpg` and its thumbnail, and update the place, photographer, licence and source in `regionalWallpapers.ts`. Use only photos whose licence allows reuse and changes (CC0, CC BY, CC BY-SA; not NC or ND).

The earlier background videos are no longer used. Eleven of them were links to mixkit.co that returned HTTP 403 (checked 2026-10-23); the four local files remain in `public/videos` (about 54 MB) until the owner decides to remove them.

## 2. The app's accent colour
A colour taken from the region's wallpaper photo becomes the app's accent, so the screen matches the picture behind it: header tabs, the caregiver hub button, the SNEHA logo tile, the setup card, main buttons, highlights and focus rings (`--primary-color`, `--primary-hover`, `--primary-soft`, `--primary-light`, `--theme-accent`; set in `App.tsx` from `primaryColor`/`accentColor` in `src/data/regionalWallpapers.ts` through `src/domain/themeColors.ts`). The colours were picked from each photo's main colours (8-colour reduction with ImageMagick):

| Region | Accent | From the photo |
|---|---|---|
| Assam | #3F7A28 | tea bushes |
| Manipur | #3F6FA6 | lake and sky |
| Meghalaya | #56632F | forested cliffs |
| Mizoram | #4C6F9A | blue hills |
| Nagaland | #7B5B4A | carved wood and stone of the gate |
| Sikkim | #1F4879 | Himalayan blue |
| Telugu | #8A5F4E | Charminar's stone |
| Tamil | #8C5E35 | temple sandstone |
| Hindi | #975C3D | ghat sandstone |
| Bengali | #4F6F95 | river and sky around the bridge |
| Kannada | #3D62A8 | sky above the palace |
| Malayalam | #55703A | palms and backwater greens |
| Marathi | #6A5248 | basalt of the Gateway |
| Gujarati | #A0502E | red earth beside the white desert |
| English | #4E6B3A | meadows and hedges |

When a photo is replaced, pick its colours again. The theme's own colours in `regionalThemes.ts` are still used for the theme picker's swatches.
- A colour that is too light for white text is darkened until it meets WCAG AA (4.5:1); this is tested for all 15 themes.
- Text, warnings, status colours, charts and high-contrast mode keep their fixed colours.
- Headings on theme-coloured panels use the `on-theme` class so they stay white.

## Tests
`src/data/regionalWallpapers.test.tsx`: every theme has its own photo and thumbnail on disk; photos are 1920 px wide and under 1 MB; every photo has an allowed licence, photographer and source; the photo shows with its credit and is darker at night.

`src/components/common/scenes/regionalScenes.test.tsx`: every theme has a scene; every scene draws at every time of day without broken shapes; night shows stars and day does not; pausing; time of day in the patient's time zone; readable white text on every theme colour.
