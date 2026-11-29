# Language and region support

Source of truth: `src/locale/registry.ts`. Text capabilities are derived from the shipped translation files, and `src/locale/registry.test.ts` fails if a claim doesn't match them (including the audio files in `public/audio`).

**No language has been reviewed by native speakers or for cultural accuracy. All content is prototype.** SNEHA never describes any language as "fully supported".

## Three separate settings (Caregiver Setup → 2. Languages)

| Setting | Controls |
|---|---|
| **Words on screen** | Patient-screen labels and the activity menu |
| **SNEHA speaks** | Spoken prompts, recorded audio, and the language of activity content |
| **SNEHA listens for** | The speech-recognition language |

None of these is inferred from location, name or region, and changing one never changes another. The regional theme is chosen separately; it no longer changes when the language changes. The patient's in-session language button ("talk to me in …") sets all three together.

## Languages offered

| Language | Patient screens | Activity content | Recorded prompts | Synthesised speech | Speech recognition |
|---|---|---|---|---|---|
| English | ✓ | ✓ | ✓ (7 questions) | Device voice (usually present) | Native (en-IN) |
| Hindi | ✓ | ✓ | ✓ | Device voice, if installed | Native (hi-IN) |
| Assamese | ✓ | ✓ | ✓ | Rarely available on devices | **Approximation:** Bengali recogniser, not tested with Assamese speakers |
| Mizo | ✓ | ✓ | ✓ | Rarely available on devices | **Approximation:** English recogniser, not tested with Mizo speakers |

Caregiver screens are in English only, in every language.

Not offered (some general text exists, but no patient screens or activities): Manipuri, Bodo, Khasi, Nepali, Bengali, Tamil, Telugu, Marathi, Kannada, Gujarati, Malayalam.

Right-to-left scripts: none are offered. Every pack declares left-to-right.

## Gemini voice conversation (signed in, with voice consent)
With the caregiver's voice consent, SNEHA's voice and the patient's answers go through Google Gemini (see [VOICE_CONVERSATION.md](VOICE_CONVERSATION.md)). This gives Assamese and Mizo a spoken voice, and real recognition in place of the Bengali/English stand-ins. Measured on 2026-10-23 with synthetic sentences spoken by Gemini (no real recordings):

| Language | Spoken by Gemini | Recognised by Gemini | Status |
|---|---|---|---|
| English | ✓ | ✓ 0% character error | works |
| Hindi | ✓ | ✓ 0.8% | works |
| Assamese | ✓ | ✓ 6.9% (3 sentences) | **needs native-speaker review** |
| Mizo | ✓ | 13.4%, one sentence misheard | **experimental** |

Synthetic speech is clearer than an older person speaking at home, so real error rates will be higher. Neither Assamese nor Mizo is "supported" until native speakers have reviewed it.

## Fallbacks
- **Screen text:** a language without patient-screen text falls back to English. It previously fell back to Assamese.
- **Speech:** recorded audio plays when it exists. Otherwise SNEHA uses a device voice *for that language only*. If none is installed, the text stays on screen for reading time, and a notice says spoken prompts aren't available. It no longer reads one language aloud with another language's voice.
- **Recognition:** if the browser has no speech recognition, the on-screen buttons remain available. The browser's speech service may send audio to its provider.

## Removing content
"Report this content" inside Object Recognition, Cultural Story and Pattern activities removes the item for that patient immediately. The reasons offered are: incorrect, offensive, upsetting, not relevant, or other. Caregivers can review removed items and turn them back on under **Caregiver Setup → Removed Activity Content**. Photo and Routine activities use the patient's own caregiver-entered data, which is edited in the Memory Bank instead.

## Known limitations
- The "no voice on this device" notice is in English plus the language's native name; it has not been translated.
- Synthesised-voice availability can't be tested in headless browsers, so it was verified only by unit tests of the voice-matching rules.
- Locale preferences and exclusions are stored on the device. The server tables (`patient_preferences`, `content_exclusions`) are ready for the sync phase.
