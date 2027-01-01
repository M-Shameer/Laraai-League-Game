# Laraai League: Project State

Updated 2026-12-30. Babylon.js + TypeScript + Vite. Only runtime dependency: `@babylonjs/core`.

## How to run
1. Install Node.js 22.12 or newer (once).
2. In this folder: `npm install` (once), then `npm run dev`.
3. Open the address it prints, normally http://localhost:5173. Stop with Ctrl+C.

Tests: `npm test`. Production: `npm run build`, then `npm run preview`. Opening `dist/index.html`
directly doesn't work.

## What works now
- **Flow:** main menu, fighter select (one or both players can take the same fighter; player 2 then wears other colours), arena select, rounds with a timer, K.O. in slow motion, time up, draw, result screen, pause, settings. Everything works with the keyboard and the mouse.
- **Arenas (5 playable):** Minar-e-Pakistan, Badshahi Mosque, Faisal Mosque, Pakistan Monument, and the older Haveli Courtyard. Mazar-e-Quaid, Swat and Hingol are listed as "coming later": they have a name and a place, but no scenery yet.
- **Fighters (3):** Ustaad Bijli, Dadi Dhamaka and Siyah Saaya, with modelled bodies, faces with expressions, separate fingers and sewn clothes. Patang Rani and Chai Toofan are only shown as "coming later".
- **Attacks:** light, heavy, kick, low, punch and kick in the air, special, the Light, Light, Heavy combo, and combination moves (below).
- **Movement:** short and full jumps, falling faster than rising, a short float at the top, soft acceleration and hard braking, a late or early jump press still counts (6 frames, 100 ms).
- **Sound:** music, wind, steps, swings, hits, blocks, specials, K.O. and menus, with three volumes in Settings.
- **HUD:** portraits, names in English and Urdu, health bars with a trail of lost health, special meter, round stars, timer, combo counter, announcements.
- **Graphics:** Low, Medium, High and Auto. Auto steps down by itself when the picture isn't smooth.

## Combination moves
The Moves screen (main menu and pause) shows them with the current keys. "Forward" is towards the opponent, on both sides.

| Input | Ustaad Bijli | Dadi Dhamaka | Siyah Saaya |
|---|---|---|---|
| Light, forward + Light | Elbow Jolt | Double Slap | Silent Elbow |
| Forward + Heavy | Pole Breaker | Hip Bump | Night Thrust |
| Down, forward + Heavy | Rising Current | Hands to Heaven | Black Wing |
| Back + Heavy | Live Wire Hook | Shawl Whirl | Crescent Heel |
| With Special, 50 power | Short Circuit (down, forward) | Scolding Stamp (down, forward; low) | Shadow Step (forward), Shadow Counter (back), Shadow Veil (down) |
| Special, 100 power | Spanner Spin | Chappal Slam | Veil Strike |

## Controls
| | Move | Jump | Crouch | Dash | Block | Light | Heavy | Kick | Low | Special |
|---|---|---|---|---|---|---|---|---|---|---|
| P1 | A / D | W | S | E | Q or Space | F | G | V | B | H |
| P2 | ← / → | ↑ | ↓ | J or / | U | I | O | K | L | P |

- Every key can be changed in Controls. A key that is already in use is swapped, and Undo brings it back.
- Holding away from the opponent also blocks. Standing block stops punches and kicks, crouch block stops low attacks.
- Crouch + light or kick gives the low attack. In the air, punch and kick keys give air attacks.
- Shift isn't used: Windows opens Sticky Keys after five quick presses.
- **Controls, Check my keyboard** goes through 16 key combinations and shows which ones your keyboard sends. **Settings, Key display** shows the arriving keys during a fight.

### What was wrong with the input
The browser delivered every key. The rules threw actions away: attacks stopped the walk, there were no air attacks and no block key, crouch + light stood up, and Shift opened Sticky Keys. A low frame rate made everything feel late as well. If a combination still fails in "Check my keyboard", the keyboard itself blocks it (many cheap ones do); use other keys or a second keyboard.

## What changed in the last step
- **Siyah Saaya** is new: hood, veil, visible eyes, mantle, embroidered borders, sash, wrapped arms and shins, and a cloak that moves as cloth. The three reference pictures didn't reach Claude Code, so it follows the written description only.
- **Ustaad Bijli and Dadi Dhamaka** got new clothes: Ustaad an embroidered waistcoat, kurta with side slits, shalwar and khussa; Dadi a red dress with gold borders and a shawl. New portraits for all three.
- **Bodies:** the cloak is a Verlet sheet, sash and shawl hang on springs. Lean from speed and acceleration, squash on landing, springs for hits, feet that stay where they stand. Rays find the floor under each foot when it isn't flat (all present floors are flat).
- **Clipping:** an arm or leg that would enter the opponent bends instead. Range and damage are unchanged.
- **Fixed on the way:** Escape in Controls or Settings during a pause also closed the pause menu; feet floated above ground lower than 0; fading made the graphics engine check materials all the time.
- **Files:** new `src/audio/`, `public/assets/audio/`, `tools/audio/`, `AUDIO_GUIDE.md`, `src/data/moves.ts`, `src/data/fighters/siyahSaaya.ts`, `src/fighters/ClothSheet.ts`, `src/arena/GroundProbe.ts`, `src/ui/screens/movesScreen.ts`, `tools/characters/{weave,veil}.mjs`, `tools/characters/fighters/saaya.mjs`, `tests/{moves,movement,audio}.test.ts`. Changed: `src/fighters/`, `src/combat/`, `src/data/`, `src/match/Stage.ts`, `src/App.ts`, `src/config.ts`, settings, menus, `tools/characters/`, `docs/`.

## Resources used
- Skills: frontend-design, ui-ux-pro-max (its rule tables; its search script needs Python, which isn't installed), modern-web-guidance, engineering debug, ui-ux-behaves, vectorlab reduced-motion, run. 21st.dev was asked for saved design rules and had none.
- This step: earshot (its rules for choosing sounds; its program needs Python, so it was not run) and the free sound packs in [SOURCES.md](src/assets/SOURCES.md).
- `Claude-Code-Game-Studios-main` is a template of instructions for making games with Claude Code. It has no Babylon.js models or textures. `git init` was run there. `/start` only loads when Claude Code is opened in that folder, so it was read, not run. The stack and queue prototype was not made.

## Key files (`src/`)
- `App.ts`: which screen is open. `match/Match.ts`: rounds and clock. `match/Stage.ts`: one arena with two fighters.
- `data/fighters/`, `data/arenas.ts`: the lists of fighters and arenas. `data/fighterConfig.ts`, `arena/arenaConfig.ts`: what they consist of.
- `combat/`, `fighters/Fighter.ts`, `fighters/spacing.ts`: the rules, 60 fixed updates per second, no drawing code.
- `fighters/FighterAnimator.ts` and `legs.ts`: choose and blend poses. `FighterBody.ts`, `FighterRig.ts`, `FighterSkin.ts`: draw them. `ClothSwing.ts`: loose cloth. `AttackEffects.ts`, `HitSparks.ts`, `ImpactParticles.ts`, `GroundDust.ts`: effects.
- `data/moves.ts`: which drawing and sound belong to an attack. `audio/`: the list of sounds, the player, and what the fight and menus play.
- `fighters/FootPlanter.ts`: keeps feet in place. `ClothSheet.ts`: cloaks. `arena/GroundProbe.ts`: height of the floor.
- `arena/Backdrop.ts`: shows a calculated landmark. `Floor.ts`, `floorDesigns.ts`: the platform. `Flags.ts`: waving flags. `FightCamera.ts`: camera.
- `input/`: `Keyboard.ts` (browser events), `PlayerKeys.ts` (keys of one player), `bindings.ts` (changed keys).
- `graphics/`: quality levels, light, shadows, materials.
- `ui/`: screens and HUD in HTML and CSS. `config.ts`: tuning numbers.
- `tests/`: automatic tests. `tools/characters`, `tools/arenas`, `tools/audio`: make the models, landmarks and music; the game doesn't need them.

Guides: [docs/new-fighter.md](docs/new-fighter.md), [docs/new-arena.md](docs/new-arena.md), [AUDIO_GUIDE.md](AUDIO_GUIDE.md). Origins and licences: [src/assets/SOURCES.md](src/assets/SOURCES.md).

## Decisions
- **Landmarks are calculated once, not drawn live.** `tools/arenas` follows light through a full 3D model and stores the result as pictures at the real distances. This gives real shadows and bounced light at a cost an old laptop can carry. The platform, flags, fighters and their shadows are live 3D.
- **Buildings follow photos and known sizes but are simplified.** They aren't exact copies. No photo is used in the game.
- **A quick press is never lost.** An attack, jump or dash pressed up to 8 frames early still happens, 20 more while the key is held. Startup and recovery were not shortened.
- **Combo rules:** 3 hits at most, damage 100%, 80%, 60%. The next attack must follow within the window in the fighter's `combo` data. When changing timing: window end + next startup must not be more than the hitstun.
- **Fighters are made by our own tools** from the free MakeHuman body. They are procedural models, not hand-sculpted studio work. A better GLB with the same joints can replace each one.
- **Specials** cost 100 meter, spent when they start. Spanner Spin hits on both sides, Chappal Slam only in front.
- With reduced motion switched on in the system there is no shake, no particles and no moving menu.

## Test results
All run on 2026-12-30 on this computer (i7-8565U, Intel UHD 620, Chrome).
- `npm test`: 2,694 checks pass. Production build passes.
- Random fights outside the project: 9,000 fights with all moves and all pairs, open floor and corner. Longest combo 3 hits.
- Real key events in the running game: 52 of 52 pass on Low and on Medium, both players on both sides. Key to attack: median 12 ms, slowest 17 ms of 40 presses (Medium).
- Sliding of standing feet during the combo, both feet added: Ustaad 176 to 0 cm, Dadi 209 to 0, Siyah 11 to 0. Other attacks 0 to 2 cm, walking 2 to 3 cm.
- Arms and legs inside the opponent at close range: up to 35 cm before, 0 cm now in all measured attacks.
- Feet on a floor tilted for the test (7 cm per metre): 0 cm off while standing and walking.
- Sound in the running game: starts with the first key; every event plays; pause makes the music quieter; volume 0 is silent; no errors.
- Frame rate at 1366 x 768 with Siyah Saaya, keys being pressed, at the Minar: Low 58 to 59, Medium 60, High 19 to 27 (29 without Siyah Saaya). With another program using the graphics card, Medium fell to 7 and some key checks failed until it stopped; close other games and videos while playing.
- Looked at in screenshots: every move of all three fighters, Siyah Saaya on both sides, jump, landing, K.O., win, and all menus.

## Known limits
- **Nobody has listened to the sounds yet.** Loudness, tuning and loops were only measured. Balance them by ear with [AUDIO_GUIDE.md](AUDIO_GUIDE.md).
- Real keyboards, Alt+Tab, the feel of the game and other graphics cards can only be checked by a person.
- The late jump (coyote time) works in the rules, but no arena has an edge to walk off yet.
- The rules use a flat floor. Feet follow small bumps, but there are no steps or platforms.
- The landmarks don't move: people and pigeons stand still.
- On High an Intel UHD 620 reaches only 19 to 29 FPS; Auto uses Medium there.
- No spoken announcer, no computer opponent, no gamepad.

## Next step
Content: the arenas Mazar-e-Quaid, Swat and Hingol, and the fighters Patang Rani and Chai Toofan, one at a time with [docs/new-arena.md](docs/new-arena.md) and [docs/new-fighter.md](docs/new-fighter.md). Before that, play a few matches, listen to the sounds and send the reference pictures for Siyah Saaya again if the look should come closer to them.
