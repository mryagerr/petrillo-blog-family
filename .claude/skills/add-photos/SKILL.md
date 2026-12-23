---
name: add-photos
description: Put real photos on a family event page, with the hidden location data removed. Use when the owner sends photos in chat, says "add these to Japan" or similar, or asks to remove a photo.
---

# Add photos to an event

Photos show on the event page, the homepage tile and the year in review, only
for people with the family link.

## Steps

1. **Find the files.** Photos sent in chat are saved in the session; look for the
   paths in the message. If you can't find them, say so and ask again.
2. **Look at every photo** before adding it. Leave one out, and say why, if it
   shows a house number, a license plate, a school name, a boarding pass, a
   ticket's barcode or somebody's address.
3. **Match the event:** `ls src/content/events/`. If it isn't clear which one,
   ask.
4. **Check that the repository is private.** The script refuses otherwise, and
   so should you: don't work around it.
5. **Add them**, best one first (the homepage shows the first):

   ```bash
   node scripts/add-photos.mjs japan-june-2026 "a.jpg=Walking through the red gates" "b.jpg=Mt. Fuji from the boat"
   ```

   After `=` goes what's in the picture, in a few plain words. First names are
   fine for the family; no last names, and no guessing who somebody is.
6. If the event has no `recap` yet, or the owner said something about the day,
   offer one line for it. Don't make one up.
7. Look at the page with `npm run dev`, then follow `ship-to-main`.

List an event's photos: `node scripts/add-photos.mjs <event>`. Take one off:
`node scripts/add-photos.mjs <event> --remove 2`.

Five to ten photos per event is plenty. The whole album belongs in Google
Photos, linked with `albumUrl`.
