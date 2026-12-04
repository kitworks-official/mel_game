# МУРИНО — Courtyard 01

A small, playable first-person Murino courtyard prototype. The second iteration adds darker fog, a flashlight, HP/stamina, two canned goods, and the original Murino audio to the existing map. No combat, quests, dialogue, AI, multiplayer, story progression, animated footage, or complex inventory.

## Run

Requires **Node.js 20.19+ or 22.12+** and npm. The lockfile is included.

```sh
npm ci
npm run dev
```

Open the Vite URL (normally `http://localhost:5173`). Click **Enter courtyard** to capture the mouse. The server binds to `0.0.0.0` and permits Arena's `.e2b.app` preview hosts. If an embedded preview blocks pointer lock, open the preview in a separate browser tab.

```sh
npm test          # collision, controller, player stats, items, flashlight, and audio tests
npm run build    # TypeScript check + production build in dist/
npm run preview  # serve the production build, normally port 4173
```

### Controls

| Input | Action |
| --- | --- |
| WASD | Move relative to the view |
| Mouse | Look |
| Space | Jump (press again after landing; no auto-bunnyhop) |
| Shift | Sprint while moving |
| F | Toggle flashlight (starts on, no battery) |
| E | Pick up an aimed-at nearby can |
| 1 | Consume Вкусность: restore up to 35 HP |
| 2 | Consume Мясная консерва: restore up to 45 stamina |
| M | Mute/unmute all audio during play |
| Esc | Release the mouse and pause |

Click **Resume walk** to continue at the same position. Losing focus clears held keys. The system's `prefers-reduced-motion` setting disables camera bob, landing dip, and sprint FOV changes. Original music starts after entering. Esc fades music out; resuming fades the same loop back in. The pause screen has separate music/effects sliders and a mute button under **Audio settings**.

## The courtyard

- Four large precast-panel apartment slabs around an approximately 77 × 72 m interior.
- Gray facades, panel seams, window frames, occasional balconies, porches, address plates, and a Murino street sign.
- Access roads, parking markings, sidewalks with low step-up curbs, fenced lawns and open paths.
- Rusty static swings, sandpit, climbing bar, benches, bins, utility cabin, bare trees, streetlights, puddle-like surfaces, dumpster, and parked cars.
- Dense exponential distance fog, substantially darker gray-green hemisphere/directional lighting, a procedural overcast sky, the original restrained vignette/grain, cached sun shadows, and a shadow-casting first-person spotlight. Darkness comes from the lights/exposure, not an added black overlay.
- Solid ground, static box collisions, gravity, jumping, sprinting, slight movement inertia, modest walk/sprint bob, and bounded landing feedback.

The environment is procedural geometry and canvas-generated textures; no remote assets, fonts, services, or postprocessing dependencies are required. Repeated geometry is instanced. Sun shadows render once; the 1024px flashlight shadow updates only when its pose changes or it is switched on. Device pixel ratio is capped at 1.7, and physics uses small substeps with an additional anti-tunneling subdivision. No volumetric cone, screen-space bloom, or extra shadowed lights are added.

## Original assets

The repository initially contained only `assets/` and `.gitattributes`, with no framework, package manager configuration, tests, or application code. It originally contained six RGBA PNGs and four MP4s. This iteration also brought the subsequently supplied asset additions from `origin/main` onto the working branch before implementation. The application was initialized with the requested **React + TypeScript + Vite + Three.js**, using npm.

Used **without modifying the source files**:

| Asset | Source dimensions | Placement |
| --- | --- | --- |
| `assets/static/артур.png` | 1084 × 1273 | Beside the eastern benches |
| `assets/static/мытя.png` | 1084 × 1024 | Near the western courtyard path |
| `assets/static/вкусность_консерва.png` | 1080 × 1080 | Red Вкусность can: HP; ground near the center path and east benches |
| `assets/static/вкусность2_консерва.png` | 1080 × 1080 | Yellow meat can: stamina; ground near the center path and east benches |

The cutouts retain their original transparency and aspect ratios. A reusable billboard system rotates them around Y to face the camera. It reads the alpha channel to anchor the lowest visible pixel to the ground **without cropping the image**. These source images are bust/object cutouts, not full-body people; their original framing is deliberately retained.

Other existing PNGs (`фог.png`, `чекушка.png`, `шляпа_золотая.png`, `шляпа_обычная.png`) remain untouched and unused. `фог.png` is a face cutout, not a fog texture; atmosphere is implemented in Three.js. The additional supplied `вкусность_мытищ.png`, `мыло.png`, and `пузырьки.png` are also left untouched and unused; they are not extra food types. All four MP4s under `assets/animated/` are untouched and intentionally unused.

## Code layout

```text
src/
  App.tsx                  Entry/pause screens, pointer-lock feedback, controls HUD
  styles.css               Responsive overlays and restrained screen effects
  PlayerHUD.tsx            Existing-identity vitals, can quantities, interaction prompt
  game/
    Game.ts                Renderer, lifecycle, frame loop, scene assembly
    Environment.ts         Procedural courtyard, instanced static props, colliders
    textures.ts            Seeded procedural surfaces and signs
    collision.ts           Engine-independent static AABB collision world
    FPSController.ts       Input, yaw/pitch, inertia, gravity, jumping, sprinting
    BillboardSystem.ts     Reusable aspect-correct horizontal-facing PNG planes
    VisualEffects.ts       Fog, lighting, static shadows, sky, camera feedback
    Flashlight.ts          Camera-following spotlight and pose-cached shadow
    PlayerStats.ts         Bounded HP, reusable damage/heal, stamina/exhaustion
    Inventory.ts           Two configurable can effects and consumption guard
    ItemSystem.ts          World can placement, aimed pickup bounds, wall occlusion
    AudioManager.ts        Gesture unlock, looping music, voice, volumes, cleanup
    assets.ts              Original image/audio URL manifest
 tests/
  collision.test.ts        Ground/walls, anti-tunneling, sliding, curbs, props, ceilings
  controller.test.ts       Movement, sprint, jump, pause/reset, look, reduced motion
  player-systems.test.ts   HP bounds, exhaustion/recovery, configurable consumption
  items-light.test.ts      Aimed/ranged pickup, wall occlusion, flashlight lifecycle
  audio.test.ts            Loop boundary, unlock, ducking, no duplicates, cleanup
```

To add a character, import an image URL and call `BillboardSystem.add({ url, position: [x, groundY, z], height, name })` in `Game.ts`. `height` is the full image-plane height in meters, including original transparent padding. New solid props must register a collider as well as visible geometry.

## Validation

- `npm run build`: passes (TypeScript + Vite). Vite reports a non-blocking bundle-size advisory: the initial JavaScript bundle includes the Three.js renderer and is approximately 768 kB minified / 215 kB gzip.
- `npm test`: **41 passing tests**.
- Headless Chromium smoke checks: original movement/pointer-lock flow plus real WAV decode and a running Web Audio context, one persistent music source, F toggling, aimed E pickup, no voice on pickup, full-stat rejection without item loss, successful HP/stamina consumption, voice non-overlap, separate volume sliders, mute, and pause/resume. No console/page errors were captured. A test-only damaged-health state was injected to exercise healing; there are **no damage sources in the game**. Screenshots compared nearby walls with the flashlight on/off and inspected the fog/HUD. Software rendering here is not a hardware performance benchmark or a subjective audio listening test.

### Manual playtest checklist

1. Enter, turn fully around, and look up/down; confirm upright, clamped mouse look.
2. Walk the center path and both side roads. Try walking into facades, cars, fences, trees, and the utility cabin.
3. Walk onto curbs, jump from ground and sidewalks, and land on/next to props.
4. Compare walking and sprinting; verify restrained bob, FOV, and landing dip.
5. Approach each cutout from different sides and view it from above/below; it stays upright and unstretched.
6. Press Esc, resume, switch tabs while moving, and confirm no stuck movement.
7. Enable OS/browser reduced motion and reload; camera motion effects should be disabled.
8. Toggle F facing a wall and a car/prop: confirm a focused falloff and occlusion/shadows, not light through walls.
9. Look down near the cans on the center path, approach within 2.2 m eye-to-item distance, and press E. Pickups should be silent. Repeat E: the same can cannot be collected twice.
10. At full health press 1: quantity stays unchanged and no phrase plays. Sprint to spend stamina, then press 2 after picking up a meat can: stamina is restored and the original phrase plays once. Repeat quickly: no second consumption or overlapping voice while the recording is active.
11. Sprint until exhausted, keep Shift held, and observe walking/gradual recovery; sprint unlocks at 25 stamina. Esc freezes stat simulation.
12. Listen through a music loop boundary, mute/unmute with M, adjust the pause-screen sliders, and confirm items/HUD never restart the music.

## Deliberate limitations

- Desktop keyboard/mouse + WebGL required; no touch or gamepad controller.
- Stylized Murino-inspired courtyard, not an accurate geographic reconstruction. Closed apartment interiors, no indoor exploration.
- Simplified static AABBs, not mesh-accurate capsule physics. Swing supports, cars, and trees have intentionally approximate collisions; small decorative details do not.
- Billboard characters are non-solid, non-interactive, unanimated cutouts. They receive lighting but do not cast dynamic shadows.
- Fixed overcast conditions and static props. Streetlight lenses are emissive, not multiple expensive shadowed point lights. Puddles have no real-time reflections. The flashlight uses ordinary surface lighting/shadows, not volumetric fog scattering.
- Performance depends on browser/GPU; no hardware benchmark or full cross-browser matrix has been run. A slow/background frame is clamped to avoid large physics jumps.
- No persistence or item respawning: reloading resets the walk, stats, inventory, and can placements. There is no arbitrary test damage key; HP stays at 100 until a future system calls `stats.damage()`.


## Iteration 02 — behavior and tuning

### Stats and supplies

`PlayerStats` exposes `damage(amount)`, `heal(amount)`, and `restoreStamina(amount)`, returning the actual bounded change. HP and stamina start at **100/100**. Negative/non-finite amounts are ignored. No fall damage, enemies, hazards, or death behavior were added.

`PLAYER_STATS_CONFIG` in `PlayerStats.ts` controls sprint drain (**18/s**), regeneration (**14/s**), post-sprint delay (**1.25 s**), and exhaustion recovery threshold (**25**). Walking does not drain stamina; after exhaustion the player walks until the threshold is reached, including when Shift stays held. The original controller's velocity damping smoothly approaches the new target speed. Paused time does not drain or regenerate stats.

`ITEM_DEFINITIONS` in `Inventory.ts` independently controls each can's target stat and amount: **Вкусность +35 HP**, **Мясная консерва +45 stamina**. Quantities begin at zero. There are two instances of each existing can image, approximately 0.3–0.4 m visible size. The first pair is on the center path near the starting point; the second pair is on the path by the eastern benches. Their appearance/transparency/aspect ratio remain unchanged.

Cans are non-solid and use a **0.25 m interaction sphere**, an eye-to-item **2.2 m pickup limit**, forward aim, and a static-collider line-of-sight test. No picking up through walls. Each instance disappears once collected. Consumption rejects empty stacks and already-full target stats, keeps the can on failure, and restores only the configured stat. A short shared cooldown and a voice-busy guard prevent accidental rapid consumption. No hunger, thirst, crafting, equipment, or general inventory UI exists.

### Original audio — both assets found and integrated

- **Music:** `assets/music/murino_OST.wav` — stereo PCM, 44.1 kHz, **54.52 s**.
- **Consumption voice:** `assets/sounds/сладость_приятность_вкусность_фраза.wav` — stereo PCM, 44.1 kHz, **4.83 s**, the supplied original recording for **«Сладость, приятность и вкусность»**.

No audio was generated, replaced, transcoded, or edited on disk. The original phrase's quiet lead-in and full duration are retained. No unrelated sound effects were added.

`AudioManager` lazily creates/resumes one Web Audio context in the Enter/Resume gesture. Original WAVs are fetched/decoded only after that gesture. One music source loops on the audio clock rather than a JavaScript timer. A **300 ms in-memory boundary crossfade** overlaps the end/start of the original music to avoid a discontinuous loop edge; there are no timer-created silent gaps. The music source is never restarted for HUD changes, pickups, consumption, volume adjustments, or pause/resume; pause/hidden state fades its gain to zero and resume fades it back in at its ongoing phase.

`AUDIO_CONFIG` sets music volume (**0.22**), effects volume (**0.95**), loop crossfade, voice duck factor (**0.16**), and the voice's fixed playback gain (**6×**). The latter compensates for the supplied recording's very low peak (~0.075); it is volume gain only, with no filtering or resynthesis. Music ducks for the entire original voice recording and smoothly returns afterward. The voice starts only from a successful consumption event, never a pickup or rejected action. If decoding is still finishing, one successful event can wait for the buffer; subsequent consumes are blocked until it finishes. Busy voices cannot be stacked or restarted.

Separate pause-screen music/effects sliders and master mute work without resetting any source. Autoplay errors are reported in the audio settings; another Enter/Resume gesture retries. A missing/failed audio file is reported as limited/unavailable audio with **no substitute**. Disposal aborts fetches, stops/disconnects sources, releases buffers, and closes the owned context, including during an in-flight load/remount.

### Remaining limitations

- Audio and visual balance were checked programmatically/screenshots in sandbox Chromium, not through a full subjective speaker/headphone listening session or a cross-browser/hardware matrix.
- Original WAVs are deliberately retained (the music download is about 9.6 MB); playback requires the initial download/decode and browser audio permission. Missing/blocked audio does not prevent exploration.
- Static box occluders are approximate, matching the existing collision architecture. Tiny decorative geometry and the character cutouts do not cast flashlight shadows. There is no costly visible volumetric beam cone; nearby lit surfaces provide flashlight feedback.
- Health restoration is prepared and tested, but no in-game damage source was invented to make the health can usable at full initial HP.
