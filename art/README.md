# Arena art and sound

Everything you see and hear in Ace, Kizuna and Orvyn TCG is made by the code in this folder. No image, video, music or speech models are used, and no stock art or samples.

```sh
node art/render.mjs                  # every picture → public/arena (needs Edge or Chrome, Node 24)
node art/render.mjs cast tcg/patch   # only some of them
FFMPEG=ffmpeg node art/sound.mjs     # the music and the voices
```

## The look: Inklight

- **A dark, ink-black world with one light.** That light is called the Signal. It's light blue in Orvyn TCG, and each Kizuna house has its own colour. A disc with thin rings around it is the Arena's mark.
- **Two or three flat tones per shape.** There are no soft gradients on people or objects.
- **Ink lines that swell and taper,** and a heavier outline around each subject.
- **A coloured rim light** on every subject, so it stands out from the dark.
- Pictures are seeded, so a run gives the same result each time.

| File | What it does |
|---|---|
| `kit.js` | The drawing kit: curves, flat shading, rim light, weather, fire, water, cities and the finishing pass |
| `people.js`, `others.js` | The character rig: faces, hair, necks and clothes |
| `cast.js` | The eight characters |
| `beings.js` | Dragons, foxes, wings, rocks, armour and blades, and a small 3D renderer for machines |
| `cars.js` | Draws the game's own 3D cars in ink |
| `kizuna.js`, `tcg.js`, `scenes.js` | The cards, the track skies and pictures, and the key art |
| `sound.mjs` | The instruments, the four tracks and the voices (importable: `speak()` gives each syllable when it falls, for lip sync) |
| `limbs.js` | Arms and hands that pose (wave, point, fist, think, shrug, present, chest), for the episodes |
| `rigs.js` | Drones and robots that move: rotors spin, lights blink, robots turn their heads, wave and walk |
| `sets.js` | Wide places for the episodes: the workshop, the track, a rooftop, the sky, a studio, a street |

## The sound

The four tracks share a short five-note call, so they sound like one family. The voices speak the cast's own made-up tongue: each written line becomes syllables, sung through a model of a vocal tract with that character's pitch, size, pace and roughness. It isn't English, so the games always caption the words.
