# Sounds and music

All sounds are listed in [sounds.json](public/assets/audio/sounds.json). To add or replace one you
put a file in a folder and change one line there. No code changes.

## Replace a sound

1. Put the new file in `public/assets/audio/`, in the folder that fits: `music`, `fighters`,
   `attacks`, `movement`, `impacts`, `ui` or `environment`.
2. Find the line with the old file in `sounds.json` and change `file`.
3. Run `npm test`, then `npm run dev`, and listen. Change `volume` until it fits.

## Add a sound

Add a line. Several lines with the same `event` take turns, so a punch doesn't sound the same twice.

    { "id": "hit-light-5", "file": "impacts/my_punch.ogg", "event": "hit.light",
      "volume": 0.6, "rate": 1, "loop": false, "enabled": true }

| Field | Meaning |
| --- | --- |
| `id` | any name that no other line has |
| `file` | the place inside `public/assets/audio/` |
| `event` | when it plays, see below |
| `volume` | 0 to 1; up to 4 for a quiet recording |
| `rate` | 1 = as recorded, 2 = twice as fast and higher, 0.5 = half as fast and deeper |
| `loop` | `true` repeats it, for music and wind |
| `enabled` | `false` switches it off without deleting the line |
| `layer` | optional. Lines of one event with different layers play together, such as a slam and a gong |
| `from` | optional, seconds. Leaves out silence at the start |
| `loopStart`, `loopEnd` | optional, seconds. The part that repeats |

Only one fighter or arena: write its id behind the event. `attack.light@dadi-dhamaka` replaces
`attack.light` for Dadi, `ambience@minar` replaces the wind at the Minar.

## Events

| Event | When |
| --- | --- |
| `music.menu`, `music.fight`, `music.victory` | menus, fight, result screen |
| `ambience` | behind the fight |
| `ui.move`, `ui.confirm`, `ui.back` | menus |
| `ui.refused` | a special without enough power |
| `round.start`, `round.fight`, `round.ko`, `round.time` | announcements |
| `move.step` | a foot reaches the floor, walking or running |
| `move.dash`, `move.jump`, `move.land`, `move.fall` | movement; `fall` is a knocked out fighter |
| `attack.light`, `.heavy`, `.kick`, `.low`, `.air`, `.special` | an attack swings |
| `attack.slap`, `move.wing`, `move.vanish`, `move.counter`, `move.answer`, `move.electric`, `move.stamp` | chosen by single moves in the fighter's file (`sound`) |
| `hit.light`, `hit.heavy`, `hit.special` | a blow lands |
| `block`, `counter` | a blow is stopped or turned back |
| `meter.full` | the special meter is full |

A new event for a new move: add its name to `SOUND_EVENTS` in
[soundRegistry.ts](src/audio/soundRegistry.ts), and use it as `sound` of the move. `soundAt` is the
frame in which it starts; without it, it starts just before the blow.

## Test

- `npm test` finds missing files, unknown events, double ids and events without a sound.
- In the game, press a key or click first: browsers allow no sound before that.
- Settings has Volume, Music and Sound effects. If only one kind is silent, look there first.
- A sound that can't be loaded is skipped and named in the browser console (F12). The game goes on.

## Files

Ogg, FLAC, WAV and MP3 work. MP3 adds a short silence, which you hear when it loops. Ogg needs a
current browser (Safari from version 18.4). Keep effects under two seconds.

Only use files you may use. CC0 is the easiest: no name has to be shown. Write every new file into
[SOURCES.md](src/assets/SOURCES.md) with its author and licence.

## Sounds made by the project

The music, the wind and a few effects are calculated by [tools/audio](tools/audio), the melodies are
in `pieces.mjs`:

    node tools/audio/build.mjs          all of them
    node tools/audio/build.mjs fight    only the fight music

It needs Google Chrome, which turns the result into Ogg files.
