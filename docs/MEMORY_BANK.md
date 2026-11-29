# Day-0 onboarding and the Memory Bank

Code: `src/domain/memoryBank.ts` (rules, with tests), `src/data/repo/memoryRepository.ts` and `memoryMigration.ts` (storage and migration), `src/components/caregiver/MemoryBankPanel.tsx` and `DayZeroChecklist.tsx` (UI).

## Day-0 checklist (Caregiver Setup)
The checklist shows what is set up and links to each place:
- name and affectionate name;
- family members (and how many have photos);
- confirmed memories;
- daily routine;
- medication and care reminders;
- things to avoid.

It also asks, under "About the patient", for:
- **how to say their name**, so prompts address them correctly;
- **topics to avoid**, so SNEHA doesn't raise distressing subjects;
- **care notes**, such as a hearing aid or the best time of day.

Nothing else is collected. Languages are set in section 2 (see LANGUAGE_SUPPORT.md).

## Memory records
Each memory has:
- a stable id and the patient id;
- a kind (person, place, event, food, music, routine, object, story, hobby, other);
- a title, description, tags and language;
- an optional person and relationship, an event date and a "check again on" date;
- an optional stored photo;
- its provenance: where it came from, who created it and when, and who last changed its state and when;
- an exclusion flag with a reason;
- a version number, and a deletion marker if deleted.

| State | Meaning | Used in activities |
|---|---|---|
| Confirmed | Entered or confirmed by a caregiver | Yes |
| Corrected | A caregiver fixed a suggestion or an outdated memory | Yes |
| Not yet confirmed | Heard in conversation (speech recognition can mishear) | **No** |
| Outdated | No longer true | No |

Allowed changes:
- not yet confirmed → confirmed (or dismissed, which deletes it);
- confirmed or corrected → outdated;
- outdated → confirmed again.

Editing a suggestion or an outdated memory makes it "corrected". "Don't use in activities" requires a reason and can be undone.

## Photos
- Only JPEG, PNG and WebP up to 10 MB are accepted. They are stored as files in IndexedDB on this device, never inside the profile or as public links.
- Saving a photo requires ticking the consent statement. The statement, who confirmed it and when are stored with the photo.
- SNEHA does not recognise faces. Activities use the names and relationships the caregiver typed.
- Photo Recall shows only family members with a real photo and **confirmed** photo memories. With no photos, it says so; it no longer shows stock photos of strangers labelled as family.

## Deletion
Deleting a memory erases its text and deletes its photo file in the same storage transaction. A tombstone (id, patient, version, deletion time) stays so that other devices can learn of the deletion once sync exists. Removing a family member also deletes their stored photo. Leaving the demo deletes all of the demo patient's memories and photos.

## Migration from earlier versions (runs once, after a backup)
- The two older memory lists were merged. Caregiver-entered items stay confirmed. Items from conversation or games become "not yet confirmed".
- Embedded photos became stored files. Linked internet images were placeholders, not the patient's own photos, so they were dropped and the memory text kept.
- Embedded family photos are moved into storage on each start until none remain.

## Removed fabrications
- Adding a "photo" memory without a photo inserted a stock image.
- New family members got a stock photo.
- Photo Recall fell back to stock photos of strangers named "Priya" and "Aarav".
- The unused setup pop-up pre-filled the demo patient and three fictional relatives.

## Not yet done
- Upload to cloud storage and sharing settings: these come with the sync phase. Photos stay on this device for now, and sharing beyond the device does not exist yet.
- Picking a photo can't be automated in the headless test browser, so photo upload is covered by unit tests, not a browser run.
- Starter pictures in the patient conversation (tea cup, drum, boat) are generic and still load from an image website. They will be bundled locally in the offline phase.
