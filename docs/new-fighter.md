# Add a new fighter

A fighter is data. The rules, animations, HUD, menus and sounds of impact read that data, so no
engine code changes. Do the steps in this order; the game runs after each of them.

## 1. Copy the data file

Copy [ustaadBijli.ts](../src/data/fighters/ustaadBijli.ts) to a new file in the same folder, for
example `patangRani.ts`, rename the constant and give it a new `id`. TypeScript tells you what is
missing: every field is explained in [fighterConfig.ts](../src/data/fighterConfig.ts).

| Part | What it decides |
| --- | --- |
| `stats` | height, body width, walking speed, health |
| `attacks` | startup, active and recovery frames, damage, reach and height of each attack |
| `buttons` | what a key does in the air or while crouching. `STANDARD_BUTTONS` fits most fighters |
| `combo` | the chain, its timing window, the input buffer and the damage scaling |
| `meter` | how fast the special meter fills |
| `moves` | attacks made with a direction and a button, see step 6 |
| `sounds` | another sound for an attack, by the event names in [AUDIO_GUIDE.md](../AUDIO_GUIDE.md) |
| `look` | proportions and all poses. It never changes the rules |

Until the fighter has its own model, keep the `model` and `portrait` of the copied fighter.

## 2. Add it to the list

Add it to `FIGHTERS` in [index.ts](../src/data/fighters/index.ts) and take its name out of
`PLANNED_FIGHTERS`. It now shows up in the fighter select. Run `npm test`: `registry.test.ts`
checks the numbers of every fighter in the list.

## 3. Make the model

Copy a recipe in [tools/characters/fighters](../tools/characters/fighters), change the face,
clothes and colours, then run:

    node tools/characters/build.mjs <folder with the MakeHuman files> <recipe name> quick

`quick` is a rough version for trying things out. Leave it out for the real one. The body comes from
the free (CC0) MakeHuman files; the clothes are sewn by the tool. If you change `proportions`, build
the model again.

A finished GLB from another program works as well if it has the same joints and the same face shapes
(`blink`, `angry`, `shout`, `hurt`, `smile`, `leftOpen`, `rightOpen`).

## 4. Pose the attacks

Each attack in `look.attacks` has poses for winding up, hitting and recovering. Make the hand or
foot arrive where the `hitbox` ends, or hits will look wrong.

## 5. Special attack

Set `meterCost` and a `name` on the `special` attack, and choose dust, shockwave, sparks and so on
in `look.effects`. A string whip is a special with a long, thin `hitbox`. Something new to draw, such
as a cloud of steam, needs one new effect in [AttackEffects.ts](../src/fighters/AttackEffects.ts).

## 6. Combination moves

Each entry of `moves` is one attack with everything it needs: `input` (directions in order, the
button, `within` = frames in which all must have been held, `after` = only as the next hit of a combo),
`attack` (the same numbers as in `attacks`, plus `meterCost`), `poses`, `effects` and `sound`.
Directions are "forward" and "back", so a move works on both sides without extra work. The longest
sequence that fits wins. Moves show up in the Moves screen by themselves.

[siyahSaaya.ts](../src/data/fighters/siyahSaaya.ts) has examples of the unusual ones: passing through
the opponent, turning a blow back and fading out. `npm test` checks the numbers of every move and
performs each of them from both sides.

## 7. Loose cloth

Two kinds, both built into the model by the recipe in `tools/characters/fighters`:

- a chain of bones, for a sash, a shawl or a braid (`addTail`; see `ustaad.mjs`, `dadi.mjs`)
- a sheet, for a cloak that lies on the back and shoulders (`new Mesh("cloak")`; see `saaya.mjs`)

The game moves them by itself: [ClothSwing.ts](../src/fighters/ClothSwing.ts) and
[ClothSheet.ts](../src/fighters/ClothSheet.ts).

## 8. Picture and sounds

`src/assets/fighters/<id>.webp` is a square, see-through picture of 512 pixels. For an own voice or
own blows add lines with `@<id>` to `sounds.json`.
