# Add a new arena

All arenas share the same fighting platform and walls. An arena is a config (names, light, floor)
plus a function that puts its surroundings into the scene.

The landmarks are far away, so they are calculated once, with real light and shadow, and stored as
pictures at their real distance. That looks better than live 3D and costs an old laptop far less.
The platform, the flags and the fighters are live 3D.

1. **Describe the place.** Copy a file in [tools/arenas/places](../tools/arenas/places), for example
   `faisal.mjs`. Sizes are in metres and `z` is the distance behind the fighters. Look at photos for
   the proportions; never use a photo itself. [kit.mjs](../tools/arenas/kit.mjs) has stone, water,
   trees, hedges, arches, domes, lamps and people.
2. **Calculate it.** The sky is a free (CC0) 4k `.hdr` from polyhaven.com, named in `light.hdr`.

       node tools/arenas/build.mjs <folder with the .hdr files> <place> quick

   `quick` takes about a minute and is grainy; without it, 5 to 12 minutes.
3. **Load it.** Copy [faisal.ts](../src/arena/faisal.ts) and change the name of the folder.
4. **Register it.** Add a config to `ARENAS` in [arenas.ts](../src/data/arenas.ts) and take the place
   out of `PLANNED_ARENAS`. `skylightTurn`, `toSun` and `sun` must match the light of the place, or
   the fighters look cut out.
5. **Make the menu picture** (`src/assets/arenas/<id>.webp`, 16:9): a screenshot of the game without
   the HUD.

Keep the tip of the landmark in the lower four fifths of the picture: the health bars cover the rest.

Its own background sound: a line with the event `ambience@<id>` in `sounds.json`, see
[AUDIO_GUIDE.md](../AUDIO_GUIDE.md).

Uneven floor: rays look for the floor once when the arena is loaded. If it isn't flat, both feet
follow it. The rules still use a flat floor, so keep bumps and slopes within a few centimetres.
