# Asset sources and licences

Every model, texture, sound and font in the game, checked on 2027-01-01. No asset has an unknown source.

- **CC0**: public domain. Free for any use, no credit needed.
- **OFL 1.1**: SIL Open Font License. Free to use and bundle; the licence text must stay with the font.
- **Project**: made for this game. It has the same licence as this repository, which has no licence file yet.

[SOURCES.md](../src/assets/SOURCES.md) has more about how the files were made.

## Models

In `src/assets`. Made by `tools/characters`: clothes, hair, jewellery and props are project work. Head, hands and feet are reshaped from the [MakeHuman](https://github.com/makehumancommunity/makehuman/blob/master/LICENSE.md) base mesh, and the skin is painted over skins from its [system assets pack](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html).

Checked: the mesh and skins match MakeHuman's official CC0 files. Building each model again gave identical skin pictures and a mesh that differs by one or two points.

| File | MakeHuman skin used | Licence |
| --- | --- | --- |
| `fighters/ustaad_bijli.glb` | `old_asian_male`, `middleage_african_male` | Project + CC0 |
| `fighters/dadi_dhamaka.glb` | `old_asian_female` | Project + CC0 |
| `fighters/siyah_saaya.glb` | `middleage_caucasian_male` | Project + CC0 |

## Textures from Poly Haven

In `src/assets`. All are [CC0](https://polyhaven.com/license), resized and converted.

Checked: the downloaded originals match the checksums that Poly Haven publishes.

| File | Source | Author | Licence |
| --- | --- | --- | --- |
| `floor_color.webp` | [red_sandstone_pavement](https://polyhaven.com/a/red_sandstone_pavement) | Amal Kumar | CC0 |
| `floor_normal.webp` | [red_sandstone_pavement](https://polyhaven.com/a/red_sandstone_pavement) | Amal Kumar | CC0 |
| `floor_orm.webp` | [red_sandstone_pavement](https://polyhaven.com/a/red_sandstone_pavement) | Amal Kumar | CC0 |
| `brick_color.webp` | [medieval_red_brick](https://polyhaven.com/a/medieval_red_brick) | Rob Tuytel | CC0 |
| `brick_normal.webp` | [medieval_red_brick](https://polyhaven.com/a/medieval_red_brick) | Rob Tuytel | CC0 |
| `brick_orm.webp` | [medieval_red_brick](https://polyhaven.com/a/medieval_red_brick) | Rob Tuytel | CC0 |
| `plaster_normal.webp` | [plastered_wall_02](https://polyhaven.com/a/plastered_wall_02) | Charlotte Baglioni | CC0 |
| `wood_color.webp` | [dark_wooden_planks](https://polyhaven.com/a/dark_wooden_planks) | Amal Kumar | CC0 |
| `wood_normal.webp` | [dark_wooden_planks](https://polyhaven.com/a/dark_wooden_planks) | Amal Kumar | CC0 |
| `sky.webp` | [kloppenheim_06_puresky](https://polyhaven.com/a/kloppenheim_06_puresky) | Greg Zaal, Jarod Guest | CC0 |
| `skylight.env` | [kloppenheim_06_puresky](https://polyhaven.com/a/kloppenheim_06_puresky) | Greg Zaal, Jarod Guest | CC0 |
| `arenas/minar/sky.webp` | [evening_road_01_puresky](https://polyhaven.com/a/evening_road_01_puresky) | Jarod Guest, Sergej Majboroda | CC0 |
| `arenas/minar/skylight.env` | [evening_road_01_puresky](https://polyhaven.com/a/evening_road_01_puresky) | Jarod Guest, Sergej Majboroda | CC0 |
| `arenas/badshahi/sky.webp` | [table_mountain_2_puresky](https://polyhaven.com/a/table_mountain_2_puresky) | Greg Zaal, Jarod Guest | CC0 |
| `arenas/badshahi/skylight.env` | [table_mountain_2_puresky](https://polyhaven.com/a/table_mountain_2_puresky) | Greg Zaal, Jarod Guest | CC0 |
| `arenas/faisal/sky.webp` | [qwantani_dusk_2_puresky](https://polyhaven.com/a/qwantani_dusk_2_puresky) | Greg Zaal, Jarod Guest | CC0 |
| `arenas/faisal/skylight.env` | [qwantani_dusk_2_puresky](https://polyhaven.com/a/qwantani_dusk_2_puresky) | Greg Zaal, Jarod Guest | CC0 |
| `arenas/monument/sky.webp` | [syferfontein_0d_clear_puresky](https://polyhaven.com/a/syferfontein_0d_clear_puresky) | Greg Zaal, Jarod Guest | CC0 |
| `arenas/monument/skylight.env` | [syferfontein_0d_clear_puresky](https://polyhaven.com/a/syferfontein_0d_clear_puresky) | Greg Zaal, Jarod Guest | CC0 |

`skylight.env` files are Babylon.js lighting data, not settings or secrets.

## Textures made for this game

In `src/assets`, except the flag drawing.

| File | Made by | Checked | Licence |
| --- | --- | --- | --- |
| `cloth_normal.webp` | `tools/characters/weave.mjs` | Built again, identical | Project |
| `cloth_tone.webp` | `tools/characters/weave.mjs` | Built again, identical | Project |
| `floors/granite_color.webp` | `tools/arenas/floors.mjs` | Built again, identical | Project |
| `floors/granite_normal.webp` | `tools/arenas/floors.mjs` | Built again, identical | Project |
| `floors/granite_orm.webp` | `tools/arenas/floors.mjs` | Built again, identical | Project |
| `floors/marble_color.webp` | `tools/arenas/floors.mjs` | Built again, identical | Project |
| `floors/marble_normal.webp` | `tools/arenas/floors.mjs` | Built again, identical | Project |
| `floors/marble_orm.webp` | `tools/arenas/floors.mjs` | Built again, identical | Project |
| `floors/octagons_color.webp` | `tools/arenas/floors.mjs` | Built again, identical | Project |
| `floors/octagons_normal.webp` | `tools/arenas/floors.mjs` | Built again, identical | Project |
| `floors/octagons_orm.webp` | `tools/arenas/floors.mjs` | Built again, identical | Project |
| `floors/sandstone_color.webp` | `tools/arenas/floors.mjs` | Built again, identical | Project |
| `floors/sandstone_normal.webp` | `tools/arenas/floors.mjs` | Built again, identical | Project |
| `floors/sandstone_orm.webp` | `tools/arenas/floors.mjs` | Built again, identical | Project |
| `ornament_color.webp` | A drawing script that is not in this repository | Built again, identical | Project |
| `ornament_normal.webp` | A drawing script that is not in this repository | Built again, identical | Project |
| `plaster_color.webp` | A drawing script that is not in this repository | Built again, identical | Project |
| `tools/arenas/flag.svg` | Drawn by hand as SVG, after the official measurements of the flag of Pakistan | Read | Project |
| `arenas/flag.webp` | `tools/arenas/flag.svg` | Built again, identical | Project |
| `arenas/minar/ground.webp` | `tools/arenas/places/minar.mjs`, lit by the sky above | Identical to the saved output of the tool | Project |
| `arenas/minar/ground_mask.webp` | `tools/arenas/places/minar.mjs`, lit by the sky above | Identical to the saved output of the tool | Project |
| `arenas/minar/reflection.webp` | `tools/arenas/places/minar.mjs`, lit by the sky above | Identical to the saved output of the tool | Project |
| `arenas/minar/things.webp` | `tools/arenas/places/minar.mjs`, lit by the sky above | Identical to the saved output of the tool | Project |
| `arenas/minar/things_mask.webp` | `tools/arenas/places/minar.mjs`, lit by the sky above | Identical to the saved output of the tool | Project |
| `arenas/badshahi/ground.webp` | `tools/arenas/places/badshahi.mjs`, lit by the sky above | Identical to the saved output of the tool | Project |
| `arenas/badshahi/things.webp` | `tools/arenas/places/badshahi.mjs`, lit by the sky above | Identical to the saved output of the tool | Project |
| `arenas/badshahi/things_mask.webp` | `tools/arenas/places/badshahi.mjs`, lit by the sky above | Identical to the saved output of the tool | Project |
| `arenas/faisal/ground.webp` | `tools/arenas/places/faisal.mjs`, lit by the sky above | Identical to the saved output of the tool | Project |
| `arenas/faisal/ground_mask.webp` | `tools/arenas/places/faisal.mjs`, lit by the sky above | Identical to the saved output of the tool | Project |
| `arenas/faisal/reflection.webp` | `tools/arenas/places/faisal.mjs`, lit by the sky above | Identical to the saved output of the tool | Project |
| `arenas/faisal/things.webp` | `tools/arenas/places/faisal.mjs`, lit by the sky above | Identical to the saved output of the tool | Project |
| `arenas/faisal/things_mask.webp` | `tools/arenas/places/faisal.mjs`, lit by the sky above | Identical to the saved output of the tool | Project |
| `arenas/monument/ground.webp` | `tools/arenas/places/monument.mjs`, lit by the sky above | Identical to the saved output of the tool | Project |
| `arenas/monument/ground_mask.webp` | `tools/arenas/places/monument.mjs`, lit by the sky above | Identical to the saved output of the tool | Project |
| `arenas/monument/reflection.webp` | `tools/arenas/places/monument.mjs`, lit by the sky above | Identical to the saved output of the tool | Project |
| `arenas/monument/things.webp` | `tools/arenas/places/monument.mjs`, lit by the sky above | Identical to the saved output of the tool | Project |
| `arenas/monument/things_mask.webp` | `tools/arenas/places/monument.mjs`, lit by the sky above | Identical to the saved output of the tool | Project |
| `arenas/haveli.webp` | Screenshot of the game | Work log, looked at | Project |
| `arenas/minar.webp` | Screenshot of the game | Work log, looked at | Project |
| `arenas/badshahi.webp` | Screenshot of the game | Work log, looked at | Project |
| `arenas/faisal.webp` | Screenshot of the game | Work log, looked at | Project |
| `arenas/monument.webp` | Screenshot of the game | Work log, looked at | Project |
| `fighters/ustaad_bijli.webp` | Screenshot of the model | Work log, looked at | Project |
| `fighters/dadi_dhamaka.webp` | Screenshot of the model | Work log, looked at | Project |
| `fighters/siyah_saaya.webp` | Screenshot of the model | Work log, looked at | Project |

The lettering in `ornament_color.webp` is a picture of words set in Windows fonts. [Microsoft allows this](https://learn.microsoft.com/en-us/typography/fonts/font-faq) for a logo or banner in a game. No Windows font file is included.

The landmarks are simplified drawings of real buildings. Photos were used only to judge proportions; none is in the game.

## Recorded sounds

In `public/assets/audio`. All are CC0 on OpenGameArt and unchanged.

Checked: every file is byte for byte the same as the original in its pack.

| File | Original | Pack | Author | Licence |
| --- | --- | --- | --- | --- |
| `attacks/cloth_whip.ogg` | `cloth1.ogg` | [50 RPG sound effects](https://opengameart.org/content/50-rpg-sound-effects) | Kenney | CC0 |
| `attacks/slice.ogg` | `knifeSlice2.ogg` | [50 RPG sound effects](https://opengameart.org/content/50-rpg-sound-effects) | Kenney | CC0 |
| `attacks/swing_air.wav` | `swish-4.wav` | [Swishes Sound Pack](https://opengameart.org/content/swishes-sound-pack) | artisticdude | CC0 |
| `attacks/swing_heavy_1.wav` | `swish-3.wav` | [Swishes Sound Pack](https://opengameart.org/content/swishes-sound-pack) | artisticdude | CC0 |
| `attacks/swing_heavy_2.wav` | `swish-7.wav` | [Swishes Sound Pack](https://opengameart.org/content/swishes-sound-pack) | artisticdude | CC0 |
| `attacks/swing_heavy_3.wav` | `swish-9.wav` | [Swishes Sound Pack](https://opengameart.org/content/swishes-sound-pack) | artisticdude | CC0 |
| `attacks/swing_kick_1.wav` | `swish-1.wav` | [Swishes Sound Pack](https://opengameart.org/content/swishes-sound-pack) | artisticdude | CC0 |
| `attacks/swing_kick_2.wav` | `swish-5.wav` | [Swishes Sound Pack](https://opengameart.org/content/swishes-sound-pack) | artisticdude | CC0 |
| `attacks/swing_kick_3.wav` | `swish-8.wav` | [Swishes Sound Pack](https://opengameart.org/content/swishes-sound-pack) | artisticdude | CC0 |
| `attacks/swing_light_1.wav` | `swish-10.wav` | [Swishes Sound Pack](https://opengameart.org/content/swishes-sound-pack) | artisticdude | CC0 |
| `attacks/swing_light_2.wav` | `swish-11.wav` | [Swishes Sound Pack](https://opengameart.org/content/swishes-sound-pack) | artisticdude | CC0 |
| `attacks/swing_light_3.wav` | `swish-12.wav` | [Swishes Sound Pack](https://opengameart.org/content/swishes-sound-pack) | artisticdude | CC0 |
| `attacks/swing_light_4.wav` | `swish-13.wav` | [Swishes Sound Pack](https://opengameart.org/content/swishes-sound-pack) | artisticdude | CC0 |
| `attacks/swing_low_1.wav` | `swish-2.wav` | [Swishes Sound Pack](https://opengameart.org/content/swishes-sound-pack) | artisticdude | CC0 |
| `attacks/swing_low_2.wav` | `swish-6.wav` | [Swishes Sound Pack](https://opengameart.org/content/swishes-sound-pack) | artisticdude | CC0 |
| `fighters/ustaad_spanner.ogg` | `metal_09.ogg` | [100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx) | rubberduck | CC0 |
| `impacts/block_1.ogg` | `sfx100v2_wood_hit_01.ogg` | [100 CC0 SFX #2](https://opengameart.org/content/100-cc0-sfx-2) | rubberduck | CC0 |
| `impacts/block_2.ogg` | `sfx100v2_wood_hit_02.ogg` | [100 CC0 SFX #2](https://opengameart.org/content/100-cc0-sfx-2) | rubberduck | CC0 |
| `impacts/block_3.ogg` | `dropLeather.ogg` | [50 RPG sound effects](https://opengameart.org/content/50-rpg-sound-effects) | Kenney | CC0 |
| `impacts/counter.ogg` | `sfx100v2_metal_hit_01.ogg` | [100 CC0 SFX #2](https://opengameart.org/content/100-cc0-sfx-2) | rubberduck | CC0 |
| `impacts/counter_gong.ogg` | `gong_02.ogg` | [100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx) | rubberduck | CC0 |
| `impacts/crash.ogg` | `slam_02.ogg` | [100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx) | rubberduck | CC0 |
| `impacts/punch_heavy_1.flac` | `hit33.mp3.flac` | [37 hits/punches](https://opengameart.org/content/37-hitspunches) | Independent.nu, submitted by qubodup | CC0 |
| `impacts/punch_heavy_2.flac` | `hit35.mp3.flac` | [37 hits/punches](https://opengameart.org/content/37-hitspunches) | Independent.nu, submitted by qubodup | CC0 |
| `impacts/punch_heavy_3.flac` | `hit36.mp3.flac` | [37 hits/punches](https://opengameart.org/content/37-hitspunches) | Independent.nu, submitted by qubodup | CC0 |
| `impacts/punch_heavy_4.flac` | `hit37.mp3.flac` | [37 hits/punches](https://opengameart.org/content/37-hitspunches) | Independent.nu, submitted by qubodup | CC0 |
| `impacts/punch_light_1.flac` | `hit09.mp3.flac` | [37 hits/punches](https://opengameart.org/content/37-hitspunches) | Independent.nu, submitted by qubodup | CC0 |
| `impacts/punch_light_2.flac` | `hit10.mp3.flac` | [37 hits/punches](https://opengameart.org/content/37-hitspunches) | Independent.nu, submitted by qubodup | CC0 |
| `impacts/punch_light_3.flac` | `hit12.mp3.flac` | [37 hits/punches](https://opengameart.org/content/37-hitspunches) | Independent.nu, submitted by qubodup | CC0 |
| `impacts/punch_light_4.flac` | `hit15.mp3.flac` | [37 hits/punches](https://opengameart.org/content/37-hitspunches) | Independent.nu, submitted by qubodup | CC0 |
| `impacts/punch_special_1.flac` | `hit21.mp3.flac` | [37 hits/punches](https://opengameart.org/content/37-hitspunches) | Independent.nu, submitted by qubodup | CC0 |
| `impacts/punch_special_2.flac` | `hit20.mp3.flac` | [37 hits/punches](https://opengameart.org/content/37-hitspunches) | Independent.nu, submitted by qubodup | CC0 |
| `impacts/slap_1.flac` | `hit11.mp3.flac` | [37 hits/punches](https://opengameart.org/content/37-hitspunches) | Independent.nu, submitted by qubodup | CC0 |
| `impacts/slap_2.flac` | `hit14.mp3.flac` | [37 hits/punches](https://opengameart.org/content/37-hitspunches) | Independent.nu, submitted by qubodup | CC0 |
| `impacts/slap_3.flac` | `hit17.mp3.flac` | [37 hits/punches](https://opengameart.org/content/37-hitspunches) | Independent.nu, submitted by qubodup | CC0 |
| `impacts/stamp.ogg` | `slam_03.ogg` | [100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx) | rubberduck | CC0 |
| `movement/dash_1.ogg` | `cloth2.ogg` | [50 RPG sound effects](https://opengameart.org/content/50-rpg-sound-effects) | Kenney | CC0 |
| `movement/dash_2.ogg` | `cloth3.ogg` | [50 RPG sound effects](https://opengameart.org/content/50-rpg-sound-effects) | Kenney | CC0 |
| `movement/jump.ogg` | `cloth4.ogg` | [50 RPG sound effects](https://opengameart.org/content/50-rpg-sound-effects) | Kenney | CC0 |
| `movement/land.ogg` | `slam_04.ogg` | [100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx) | rubberduck | CC0 |
| `movement/step_1.ogg` | `footstep00.ogg` | [50 RPG sound effects](https://opengameart.org/content/50-rpg-sound-effects) | Kenney | CC0 |
| `movement/step_2.ogg` | `footstep01.ogg` | [50 RPG sound effects](https://opengameart.org/content/50-rpg-sound-effects) | Kenney | CC0 |
| `movement/step_3.ogg` | `footstep02.ogg` | [50 RPG sound effects](https://opengameart.org/content/50-rpg-sound-effects) | Kenney | CC0 |
| `movement/step_4.ogg` | `footstep04.ogg` | [50 RPG sound effects](https://opengameart.org/content/50-rpg-sound-effects) | Kenney | CC0 |
| `movement/step_5.ogg` | `footstep06.ogg` | [50 RPG sound effects](https://opengameart.org/content/50-rpg-sound-effects) | Kenney | CC0 |
| `movement/step_6.ogg` | `footstep07.ogg` | [50 RPG sound effects](https://opengameart.org/content/50-rpg-sound-effects) | Kenney | CC0 |
| `ui/back.ogg` | `switch_01.ogg` | [100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx) | rubberduck | CC0 |
| `ui/bell.ogg` | `bell_01.ogg` | [100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx) | rubberduck | CC0 |
| `ui/confirm.ogg` | `switch_02.ogg` | [100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx) | rubberduck | CC0 |
| `ui/gong.ogg` | `gong_01.ogg` | [100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx) | rubberduck | CC0 |
| `ui/move.wav` | `click3.wav` | [51 UI sound effects](https://opengameart.org/content/51-ui-sound-effects-buttons-switches-and-clicks) | Kenney | CC0 |
| `ui/refused.ogg` | `wooden_03.ogg` | [100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx) | rubberduck | CC0 |

## Music and sounds made for this game

In `public/assets/audio`. Composed and calculated by `tools/audio`, without samples or voices.

Checked: building them again gave identical files.

| File | Made by | Licence |
| --- | --- | --- |
| `music/fight.ogg` | `tools/audio/pieces.mjs` | Project |
| `music/menu.ogg` | `tools/audio/pieces.mjs` | Project |
| `music/victory.ogg` | `tools/audio/pieces.mjs` | Project |
| `environment/wind.ogg` | `tools/audio/pieces.mjs` | Project |
| `fighters/ustaad_spark.ogg` | `tools/audio/pieces.mjs` | Project |
| `fighters/saaya_vanish.ogg` | `tools/audio/pieces.mjs` | Project |
| `fighters/saaya_guard.ogg` | `tools/audio/pieces.mjs` | Project |
| `ui/meter_full.ogg` | `tools/audio/pieces.mjs` | Project |

## Fonts

In `src/assets`. Checked: identical to the files that [Fontsource](https://fontsource.org) publishes.

| File | Font | Author | Licence |
| --- | --- | --- | --- |
| `fonts/rajdhani-500.woff2` | [Rajdhani](https://fontsource.org/fonts/rajdhani) | Indian Type Foundry | [OFL 1.1](../src/assets/fonts/OFL-rajdhani.txt) |
| `fonts/rajdhani-600.woff2` | [Rajdhani](https://fontsource.org/fonts/rajdhani) | Indian Type Foundry | [OFL 1.1](../src/assets/fonts/OFL-rajdhani.txt) |
| `fonts/rajdhani-700.woff2` | [Rajdhani](https://fontsource.org/fonts/rajdhani) | Indian Type Foundry | [OFL 1.1](../src/assets/fonts/OFL-rajdhani.txt) |
| `fonts/noto-nastaliq-urdu-700.woff2` | [Noto Nastaliq Urdu](https://fontsource.org/fonts/noto-nastaliq-urdu) | The Noto Project Authors | [OFL 1.1](../src/assets/fonts/OFL-noto-nastaliq-urdu.txt) |

## Names and likeness

- **Fighters:** Ustaad Bijli, Dadi Dhamaka, Siyah Saaya, and the planned Patang Rani and Chai Toofan. A web search on 2027-01-01 found no known character or person with any of these names. This is not a trademark search.
- **Faces:** mixed from general MakeHuman shapes. No photo or scan of a chosen person was used.
- **Sounds:** there are no voices or spoken lines.
