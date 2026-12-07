# МУРИНО — Forest Burmaldy campaign

First-person React/TypeScript/Three.js campaign: **Interseasonal Train → crashed apartment / Druun introduction → Forest Burmaldy → freight-elevator departure**. Task 09 extends the existing implementation with a permanent scripted companion, the first separate Murino location, hammam/resource quest, crowbar combat and persistent optional exploration. The original residential district, three-floor interiors, bus and old save route are retained; **Murino campaign locations are not physical apartment floors or seasons**. No next location has been invented. The historical iteration reports below describe their original scope. The latest functional changes and explicit acceptance limits are in [TASK13_REPORT.md](TASK13_REPORT.md). Silent companion walking, original-aspect footage, 2D mushroom billboards and gradual rest supersede the old Task 09 descriptions.

## Current campaign: Научный комплекс

The third floor includes its twelve main missions, four optional objectives, ship preparation,
Courier boarding, launch, turret battle and chapter ending. It can be entered from the completed
store floor or **Выбор этажа → Научный комплекс**.

The visual/gameplay polish replaces the spider rigs, handless Fogoinator and shuttle models;
adds pooled plasma effects, physical drain controls and destructible core protection;
and integrates mouse-wheel weapon selection with the existing equipment/save/HUD systems.
Ventilation is ceiling-suspended with physical emergence; shared walls and doorway lintels
are built from a single tested visual/collision boundary plan.
**Wheel up/down** cycles acquired tools; **3 / 9 / 0** still select crowbar/saw/plasma.
See [third-floor implementation](reports/lab/REPORT.md) and
[visual and gameplay polish / validation](reports/lab/POLISH.md).

Druun now has event-bound silent reactions, occasional clean-source smirks, a two-minute AFK
address, delayed humming during actual shared elevator travel, and an original voiced clap/
“Поехали!” after boarding the shuttle. See [behaviour, audio rules and validation](reports/druun/IMPLEMENTATION.md).

The dated reports below are historical milestones, not the current test totals or scope.

## GitHub Pages — готовая сборка

Готовый сайт хранится в **[`docs/`](docs/)** этого же репозитория. В Pages используется
**Deploy from a branch → main → /docs**. Адрес: **https://kitworks-official.github.io/mel_game/**.

Для обновления выполните `npm ci` и `npm run build:pages`, затем включите обновлённую
папку `docs` в PR вместе с изменениями исходников. Обычный `npm run build` продолжает
собирать в `dist`. [Подробная инструкция](deliverables/GITHUB_PAGES.md).

## Run

Requires **Node.js 20.19+ or 22.12+** and npm. The lockfile is included.

```sh
npm ci
npm run dev
```

Open the Vite URL (normally `http://localhost:5173`). Click **Start campaign** (or **Continue campaign** when a checkpoint exists) to capture the mouse and unlock original audio/video. **New campaign** in the pause/menu screen resets saved progress after confirmation. The server binds to `0.0.0.0` and permits Arena's `.e2b.app` preview hosts. If an embedded preview blocks pointer lock, open the preview in a separate browser tab.

```sh
npm test          # 147 tests: walking, district/stairs/doors, bus, stats/items, light/fog, audio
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
| F | Toggle the flashlight after picking it up; charge drains only while switched on during play |
| B | Replace a depleted flashlight battery with one spare |
| E | Open an aimed-at unlocked door, enter/exit the bus, or pick up a nearby can |
| R | Toggle bus ignition while stopped |
| 1 | Consume Вкусность: restore up to 35 HP |
| 2 | Consume Мясная консерва: restore up to 45 stamina |
| 3 / Left mouse | Equip crowbar / melee attack in the forest |
| 4 / 5 / 6 | Activate Ordinary / Golden / Universal Shlyapnost (one effect at a time) |
| M | Mute/unmute all audio during play |
| Esc | Release the mouse and pause |

Click **Resume** to continue at the same position/sequence time. Losing focus clears held keys. The system's `prefers-reduced-motion` setting disables camera bob, landing dip, and sprint FOV changes. The Druun video starts after the campaign-start gesture; original music begins only after arrival in Murino. Esc fades music out; resuming fades the same loop back in. The pause screen has separate music/effects/engine sliders and a mute button under **Audio settings**.

## The courtyard

- Four large precast-panel apartment slabs around an approximately 77 × 72 m interior.
- Gray facades, panel seams, window frames, occasional balconies, porches, address plates, and a Murino street sign.
- Access roads, parking markings, sidewalks with low step-up curbs, fenced lawns and open paths.
- Rusty static swings, sandpit, climbing bar, benches, bins, utility cabin, bare trees, streetlights, puddle-like surfaces, dumpster, and parked cars.
- Dense exponential distance fog, substantially darker gray-green hemisphere/directional lighting, a procedural overcast sky, the original restrained vignette/grain, cached sun shadows, and a shadow-casting first-person spotlight. Darkness comes from the lights/exposure, not an added black overlay.
- Solid ground, static box collisions, gravity, jumping, sprinting, slight movement inertia, modest walk/sprint bob, and bounded landing feedback.

The environment is procedural geometry and canvas-generated textures; no remote assets, fonts, services, or postprocessing dependencies are required. Repeated geometry is instanced. Sun shadows are cached and refreshed on entering a new 32 m region; the 1024px flashlight shadow updates only when its pose changes or it is switched on. Device pixel ratio is capped at 1.7, and physics uses small substeps with an additional anti-tunneling subdivision. No volumetric cone, screen-space bloom, or extra shadowed lights are added.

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

Other existing PNGs (`фог.png`, `чекушка.png`, `шляпа_золотая.png`, `шляпа_обычная.png`) remain untouched and unused. `фог.png` is a face cutout, not a fog texture; atmosphere is implemented in Three.js. The additional supplied `вкусность_мытищ.png`, `мыло.png`, and `пузырьки.png` are also left untouched and unused; they are not extra food types. The original four MP4s under `assets/animated/` remain untouched and unused. Five additional clips were supplied for Task 05; only `бэм_бэм_бэм.mp4` is used in this prologue, with the other four reserved and unused.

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
    SurfaceMaterials.ts    Meter-scale instanced box projection, shared surface palettes
    collision.ts           Engine-independent static AABB collision world
    FPSController.ts       Input, yaw/pitch, inertia, gravity, jumping, sprinting
    BillboardSystem.ts     Reusable aspect-correct horizontal-facing PNG planes
    VisualEffects.ts       Fog, lighting, static shadows, sky, camera feedback
    Flashlight.ts          Camera-following spotlight and pose-cached shadow
    FlashlightBattery.ts   Configurable installed charge, spare counter and replacement
    PlayerStats.ts         Bounded HP, reusable damage/heal, stamina/exhaustion
    Inventory.ts           Two configurable can effects and consumption guard
    ItemSystem.ts          World can placement, aimed pickup bounds, wall occlusion
    AudioManager.ts        Gesture unlock, looping music, voice, volumes, cleanup
    assets.ts              Original image/audio URL manifest
    district/
      layout.ts            Shared render/collision blueprints: two three-floor buildings
      StaticBatch.ts       Reusable instanced static boxes and beams
      DistrictEnvironment.ts Streets, yards, facades, props, visible boundaries
      Cityscape.ts         Eight varied closed residential blocks + five distant silhouettes
      DistrictDetails.ts   Curated garden/playground/service/gutter detail clusters
      InteriorSystem.ts    Lazy interior geometry, furnishings, floor labels
      DoorSystem.ts        Aim/LOS interaction, locked doors, collision and animation
    campaign/
      CampaignState.ts     Pure chapter flags, checkpoints, validated versioned save state
      CampaignDirector.ts  Scene/control/audio integration and player/world snapshots
      TrainSequence.ts     Seated first-person carriage, video chroma key, Fog/laser/crash
      ApartmentLayout.ts   Shared furniture/walls/wreck/stair collision blueprint
      ApartmentScene.ts    First playable rooms, starter pickups, doors and lift triggers
      Elevator.ts          Reusable physical cabin and sliding doors/display
      ArrivalLifts.ts      Six real landings attached to existing building corridors
      InteractionTrigger.ts Reusable aim/range/occlusion/objective interaction trigger
      PrologueMaterials.ts Shared procedural wood, wallpaper, cloth and surface finishes
    vehicle/
      BusModel.ts          Pure bounded body/glass/frame/detail blueprint
      BusPhysics.ts        Engine state, arcade motion, OBB collisions, safe exit
      BusSystem.ts         Procedural bus, rolling wheels, driver camera and targets
 tests/
  collision.test.ts        Ground/walls, anti-tunneling, sliding, curbs, props, ceilings
  controller.test.ts       Movement, sprint, jump, pause/reset, look, reduced motion
  player-systems.test.ts   HP bounds, exhaustion/recovery, configurable consumption
  items-light.test.ts      Aimed/ranged pickup, wall occlusion, flashlight lifecycle
  audio.test.ts            Loop boundary, unlock, ducking, engine/door lifecycle, cleanup
  district.test.ts         Continuous three-floor routes, rooms, upper barriers, doors
  bus.test.ts              Driving, braking, reverse, collisions, arch, engine, exits
  atmosphere.test.ts       Per-fragment radial fog configuration and unfogged sky
  visual-polish.test.ts    Bus glazing bounds, surface shaders, building/road clearance
  campaign.test.ts         Sequence/checkpoint/save, starter battery, furnished apartment routes
```

To add a character, import an image URL and call `BillboardSystem.add({ url, position: [x, groundY, z], height, name })` in `Game.ts`. `height` is the full image-plane height in meters, including original transparent padding. New solid props must register a collider as well as visible geometry.

## Validation

- `npm run build`: passes (TypeScript + Vite). Vite reports a non-blocking bundle-size advisory: the initial JavaScript bundle includes the Three.js renderer and is approximately 855 kB minified / 246 kB gzip.
- `npm test`: **83 passing tests**.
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
- Stylized Murino-inspired district, not an accurate geographic reconstruction. Only buildings 7А and 9Б have explorable interiors; all other buildings are closed scenery.
- Simplified static AABBs, not mesh-accurate capsule physics. Swing supports, cars, and trees have intentionally approximate collisions; small decorative details do not.
- Billboard characters are non-solid, non-interactive, unanimated cutouts. They receive lighting but do not cast dynamic shadows.
- Fixed overcast conditions and static props. Streetlight lenses are emissive, not multiple expensive shadowed point lights. Puddles have no real-time reflections. The flashlight uses ordinary surface lighting/shadows, not volumetric fog scattering.
- Performance depends on browser/GPU; no hardware benchmark or full cross-browser matrix has been run. A slow/background frame is clamped to avoid large physics jumps.
- No item respawning within a campaign. Versioned local campaign persistence now preserves checkpoints, player supplies/stats/charge, opened doors, world pickups and bus state across reloads. There is no arbitrary test damage key; HP stays at 100 until a future system calls `stats.damage()`.


## Iteration 02 — behavior and tuning

### Stats and supplies

`PlayerStats` exposes `damage(amount)`, `heal(amount)`, and `restoreStamina(amount)`, returning the actual bounded change. HP and stamina start at **100/100**. Negative/non-finite amounts are ignored. No fall damage, enemies, hazards, or death behavior were added.

`PLAYER_STATS_CONFIG` in `PlayerStats.ts` controls sprint drain (**18/s**), regeneration (**14/s**), post-sprint delay (**1.25 s**), and exhaustion recovery threshold (**25**). Walking does not drain stamina; after exhaustion the player walks until the threshold is reached, including when Shift stays held. The original controller's velocity damping smoothly approaches the new target speed. Paused time does not drain or regenerate stats.

`ITEM_DEFINITIONS` in `Inventory.ts` independently controls each can's target stat and amount: **Вкусность +35 HP**, **Мясная консерва +45 stamina**. Quantities begin at zero. There are two instances of each existing can image, approximately 0.3–0.4 m visible size. The first pair is on the center path near the starting point; the second pair is on the path by the eastern benches. Their appearance/transparency/aspect ratio remain unchanged.

Cans are non-solid and use a **0.25 m interaction sphere**, an eye-to-item **2.2 m pickup limit**, forward aim, and a static-collider line-of-sight test. No picking up through walls. Each instance disappears once collected. Consumption rejects empty stacks and already-full target stats, keeps the can on failure, and restores only the configured stat. A short shared cooldown and a voice-busy guard prevent accidental rapid consumption. No hunger, thirst, crafting, equipment, or general inventory UI exists.

### Original audio — both assets found and integrated

- **Music:** `assets/music/murino_OST.wav` — stereo PCM, 44.1 kHz, **54.52 s**.
- **Consumption voice:** `assets/sounds/сладость_приятность_вкусность_фраза.wav` — stereo PCM, 44.1 kHz, **4.83 s**, the supplied original recording for **«Сладость, приятность и вкусность»**.

No audio was generated, replaced, transcoded, or edited on disk. The original phrase's quiet lead-in and full duration are retained. Iteration 03 additionally uses the three supplied door/engine recordings listed below; no unrelated sound effects were added.

`AudioManager` lazily creates/resumes one Web Audio context in the Enter/Resume gesture. Original WAVs are fetched/decoded only after that gesture. One music source loops on the audio clock rather than a JavaScript timer. A **300 ms in-memory boundary crossfade** overlaps the end/start of the original music to avoid a discontinuous loop edge; there are no timer-created silent gaps. The music source is never restarted for HUD changes, pickups, consumption, volume adjustments, or pause/resume; pause/hidden state fades its gain to zero and resume fades it back in at its ongoing phase.

`AUDIO_CONFIG` sets music volume (**0.22**), effects volume (**0.95**), loop crossfade, voice duck factor (**0.16**), and the voice's fixed playback gain (**6×**). The latter compensates for the supplied recording's very low peak (~0.075); it is volume gain only, with no filtering or resynthesis. Music ducks for the entire original voice recording and smoothly returns afterward. The voice starts only from a successful consumption event, never a pickup or rejected action. If decoding is still finishing, one successful event can wait for the buffer; subsequent consumes are blocked until it finishes. Busy voices cannot be stacked or restarted.

Separate pause-screen music/effects sliders and master mute work without resetting any source. Autoplay errors are reported in the audio settings; another Enter/Resume gesture retries. A missing/failed audio file is reported as limited/unavailable audio with **no substitute**. Disposal aborts fetches, stops/disconnects sources, releases buffers, and closes the owned context, including during an in-flight load/remount.

### Remaining limitations

- Audio and visual balance were checked programmatically/screenshots in sandbox Chromium, not through a full subjective speaker/headphone listening session or a cross-browser/hardware matrix.
- Original WAVs are deliberately retained (the music download is about 9.6 MB); playback requires the initial download/decode and browser audio permission. Missing/blocked audio does not prevent exploration.
- Static box occluders are approximate, matching the existing collision architecture. Tiny decorative geometry and the character cutouts do not cast flashlight shadows. There is no costly visible volumetric beam cone; nearby lit surfaces provide flashlight feedback.
- Health restoration is prepared and tested, but no in-game damage source was invented to make the health can usable at full initial HP.


## Iteration 03 — Murino expansion

### District and navigation

The original courtyard, characters, can placements, paths and identity are retained. Its southern slab now has a **14 m wide, 4.8 m clear archway** to the district instead of an invisible perimeter blocker. The finite district bounds span **302 × 306 m**, about **7.6×** the old 110 × 110 m envelope. Bus-wide boulevards connect central and outer yards, parking areas, sidewalks and playgrounds. Road-end barriers/fences make map limits visible.

Leave the starting courtyard through the southern arch, follow the central road, and find the entrances of **7А on the left and 9Б on the right** beyond the first cross street. Signs identify entrances and floors. A broad loop connects the side boulevards with cross streets, with space for the bus to turn. Parked cars, bins, benches, streetlights, utility boxes, cables, fences, playground frames, asphalt repairs, lane/parking markings and distant slabs fill the district without adding traffic or NPC systems.

Facades reuse seeded panel/window textures with dark, dim, boarded and cracked windows, seams and stains, plus instanced balconies/enclosed balconies, AC boxes, drainpipes, old entry doors and canopies. Materials stay subdued gray-green. A matching unfogged sky and radial exponential fog hide the high ends of the repeated facades even when looking upward; no black overlay or brighter world lighting was added.

### Two gigantic buildings, exactly three accessible floors each

- **7А:** 156 m apparent slab, left-hand stairwell, rear-room partition farther back.
- **9Б:** 174 m patched slab, right-hand stairwell, different rear-room partition and service alcove.
- Both have a walk-in entrance/lobby, corridors and switchback stairs/half-landings connecting **floors 1, 2 and 3**. Each floor has two openable apartment doors and an additional openable rear-room door, sparse abandoned furniture, dirty glazed windows and floor signs. The flashlight is useful in the dark rooms.
- A short stair stub on floor 3 ends at a **locked upper door and solid barricade**; there is no accessible fourth floor. Finite solid upper volumes and repeated facades create the apparently endless height, not hundreds of simulated rooms.
- Render geometry for interiors loads within 66 m and hides beyond 80 m; collision and door definitions are registered in advance. Loaded geometry is retained until scene disposal, avoiding repeated allocation while walking between buildings.
- **E** requires aim, proximity and clear line of sight. Opening disables the corresponding collider and animates the door. Doors remain open for this session. Locked doors do not open or play a sound; repeated E cannot replay an already opened door. The shared door source prevents overlapping recordings.

### Bus

There was no supplied vehicle model, so the bus uses lightweight procedural geometry: pale/green body, wheels, windows, head/tail lights, passenger doors, seats, rails, dashboard and driver area. It starts on the courtyard's southern road, accessible immediately.

Approach the **left driver door** and press **E** to sit in first-person driver view. Entry starts the engine once. **W** accelerates, **S** brakes then reverses, **A/D** steer, **Space** applies the handbrake, and **R** toggles ignition while stopped. **E** exits only below 0.4 m/s and only if a walkable spot beside the bus is clear. If blocked, stop elsewhere; the player is never placed under the bus. Exiting turns the engine off.

The HUD switches to speed, reverse/engine status and driving hints. Movement is a ground-constrained arcade bicycle model with gradual acceleration/braking, speed-dependent steering, rolling wheels and restrained body motion; max forward speed is 9 m/s (32.4 km/h), reverse 3.2 m/s, and off-road speed is reduced. Substepped oriented-box/static-box collisions prevent driving through buildings, vehicles and barriers. Walking input/camera translation is suspended while seated, without replacing the existing FPS controller. Escape pauses driving and fades the engine mix.

### Exact new original audio files

All three supplied recordings were found and integrated **without editing or replacing their source files**:

| Role | Exact path | Original format / duration |
| --- | --- | --- |
| Engine start | `assets/sounds/мотор_стартует.wav` | Stereo PCM 24-bit, 48 kHz, 2.516 s |
| Running engine | `assets/sounds/мотор_работает.wav` | Mono PCM 16-bit, 48 kHz, 3.900 s |
| Successful door opening | `assets/sounds/открытие_двери.wav` | Mono PCM 16-bit, 48 kHz, 1.789 s |

The existing `AudioManager` owns all playback. The engine has explicit off/starting/running states; acceleration never creates extra loops or replays the start. The motor recording uses a **120 ms in-memory loop-boundary crossfade**, smoothed gain/load pitch, and a short fade/stop on shutdown. A separate engine slider (default 0.42) does not change music/effects volumes. The original consumption voice still ducks music and also reduces the engine mix. No generated audio, substitutes or new voice lines were used. Original music, voice, PNGs and unused MP4s remain intact.

### Expansion validation and limitations

- **61/61 automated tests pass**, including continuous outdoor → floor 1/2/3 → apartments/rear rooms → upper barricade → outdoors traversal for **both** buildings. This test exposed and fixed insufficient stair headroom from filled stair blocks; thin physical treads now preserve head clearance.
- Bus tests cover acceleration/braking/reverse, steering, static collision, original-courtyard arch clearance, engine transitions and blocked/safe exit candidates. Door tests cover aim/range/occlusion, successful opening, repeat rejection and locked doors. Audio tests cover non-overlapping door effects, single engine start/loop, shutdown, independent volumes and voice ducking. Existing gameplay regressions remain covered.
- Chromium integration smoke verified real decoding of all three new WAVs, enter/start/drive/moving-exit rejection/restart/safe exit, both entrance doors, silent locked upper access, lazy interiors and unchanged stats/inventory. A six-waypoint district circuit through the original arch completed with **zero collisions**. No page or console errors were captured. Screenshot review covered giant facades, both lobbies, stairs, floor 3, bus exterior and driver view.
- `npm run build` passes; no new runtime or development dependencies. The non-blocking Vite bundle-size advisory remains.
- This is simplified arcade driving, not suspension/rigid-body simulation. There are no opening passenger-door mechanics, traffic, passengers, multiple vehicles or vehicle damage. Doors are one-way-open rather than a general hinge/closing simulation. Upper floors and other slabs are scenery. Collision uses simple boxes; decorative details may be non-solid.
- Sandbox Chromium used software WebGL. No hardware performance claim, full cross-browser matrix or subjective headphone/speaker listening test is implied by the automated checks. Original WAV downloads still require audio permission and initial decoding. Nothing persists across reloads.


## Iteration 04 — visual correction and polish

No gameplay mechanics, vehicles, maps, characters, audio, HUD redesign or dependencies were introduced in this pass. Existing bus physics/controls/ignition/entry/exit, both three-floor interiors, stats, inventory, PNG sprites and all five original audio recordings are retained.

### Bus diagnosis and correction

The old side-window loop advanced pillars through local z=4.1, then added a pane centered another 0.61 m beyond each pillar. Its final pane ended at **z=5.28**, almost one meter beyond the **z=4.3** rear body limit. The front end of the side window run was also poorly covered. The rear already had a thin glass box, but lacked a coherent pillar/header/seal assembly; very low glass opacity (0.13) made it read as an unfinished opening.

`BusModel.ts` now defines explicit side-section edges between **−4.10 and +4.10 m**. All 18 glass pieces fit strictly inside the 2.65 × 8.6 m body envelope, inset from the exterior skin. Both front and rear have two matching panes, corner/center pillars, rubber borders and waist/header rails. Side pillars and seals close the gaps; panes do not overlap adjacent sections. Glass is muted green-gray, double-sided, roughness 0.26, opacity **0.43**, depth-write disabled and non-shadow-casting, so seats remain visible without a glassless appearance. All parts remain local children of the moving bus root.

The lower skirt is split around four true wheel openings with semicircular arch borders. Roof/gutters, end panels, bumpers, driver/passenger-door outlines, grab poles, seats and dashboard align with the same dimensions. Rear engine grille, stop/indicator light clusters, plate mounts, mirror housings/arms/faces, front wipers and roof vents complete the model. These are simple low-poly details, not a replacement model. The existing driver-door E interaction remains; passenger doors are visual as before, not a newly invented opening mechanic.

### Why ground looked blank

There were **two underlying causes**, not missing texture files:

1. Fixed texture repeats were shared by instanced boxes ranging from narrow curbs to 302 m terrain bands. Native 0–1 box UVs stretched concrete over long pavements and scaled asphalt inconsistently.
2. The previous radial-fog hook interpolated **vertex distances** across each face. All corners of a large ground face could be far away even when its center was directly under the player, washing nearby material detail into the fog color.

The fog hook now interpolates view-space **position** and measures radial distance **per fragment**. Fog density **0.024**, exposure **0.88**, colors, lights and flashlight settings are unchanged. Distant roofs still disappear into fog, while nearby ground actually receives visible surface detail.

`SurfaceMaterials.ts` uses instancing-aware, normal-directed world-space projection at **4 m per tile** for asphalt/grass/soil and **3 m per tile** for concrete. One standard map sample is reused at constant scale on large and small geometry, including vertical curb faces. Four seeded **512 × 512** procedural map types provide aggregate, wrapped hairline cracks, periodic wear, concrete joints, sparse grass blades and granular soil; low-frequency world-space modulation reduces identical repeating patches. Texture wrap, mipmaps and anisotropy are configured, and maps are shared within each environment palette. Existing canvas texture infrastructure is reused; no remote textures or image assets were downloaded or altered.

Intentional mapped materials now cover the original and expanded terrain, roads, pavements, curbs, entrance pads, lawn/soil patches, repairs/puddles, and interior floors/stairs. Faded marking materials, irregular repairs, circular manholes, slotted drains and shallow puddles add local variation rather than hiding the map under one overlay.

### Residential composition and environment clusters

The district has **14 residential complexes**: four original courtyard complexes (the southern arch building has two wings), two enterable giant slabs, and **eight** exterior-only blocks. Five additional noninteractive silhouettes sit beyond the playable bounds. The two enterable buildings still have exactly three accessible floors each.

Closed blocks use varied footprints, lengths, front orientations, facade offsets, three detail styles, different entrance spacing and muted panel tints. Heights range from **64 to 148 m** for these blocks; the existing enterable slabs remain 156/174 m. Outer-yard bars and northern blocks frame the old courtyard; two side-district blocks now sit closer to the middle streets; two southern blocks enclose the later courtyards. All boulevards and the original arch remain clear. Balconies alternate enclosed/open treatments, with plinths, canopies, old doors, stairwell glazing, AC units, drainpipes, cable lines and restrained stains on the near facades; upper/distant floors stay inexpensive textured volumes.

Added details are arranged in small purposeful groups:

- Gutter drains, service manholes, worn pedestrian markings, asphalt repair patches and shallow puddles near roads/parking.
- Bare trees with soil beds, small varied shrubs, additional old benches/bins and restrained litter near seating.
- A neglected swing frame in one outer yard and a seesaw in the other, each on a separate soil/sand patch.
- Utility-building roof trims, vents, warning signs, stacked old boards, small service boxes and poles with sagging cables.
- Entrance curbstones and residential-zone signs, with routes and door approaches kept unobstructed.

Rotations, plank lengths, small sizes and material variants differ deterministically rather than using uncontrolled scatter. Trees have simple trunk colliders; tiny litter, grilles, bushes, puddles, cables and most facade details are non-solid. No dynamic lights or shadow-map resolutions were added.

### Verification and rendering cost

- **71/71 tests pass**. The ten new polish tests cover every glass pane's bounds, side-section ordering, complete rear assemblies, wheel openings, rigid moving transforms, world-surface/fog shader composition, invalid texture scales, building count/variation/distribution, bus-width clearance on all boulevards and rotated instance/collider bounds.
- Existing continuous walking tests still traverse both buildings' three floors/apartments/rear rooms, reach the physical upper barrier and return outdoors. Existing controller, flashlight, stats, inventory, door and engine/audio tests still pass.
- Chromium functional regression: real audio decoding; bus enter/start/drive/brake/restart/moving-exit rejection/safe exit; six-waypoint district driving circuit **with zero collisions**; both entrance doors and their sound; locked-door silence; lazy interiors and unchanged HP/stamina/inventory. **No console/page errors.**
- Browser material/scene audit: all sampled surface variants have loaded 512 px maps, positive world tiling and non-flat pixel variation; **18** correctly configured transparent panes; moved glazing round-trip transform error below 1e−10; eight closed blocks and five distant silhouettes; only the original **two shadowed lights**. Screenshot review covered front/side/rear and moved bus, roads, sidewalks, grass, facades, original courtyard and stairs.
- `npm run build` passes (TypeScript + Vite); `git diff --check` passes. JS is approximately **816 kB minified / 233 kB gzip**, versus about 799/226 before this polish. The existing bundle-size advisory remains non-blocking.
- Added geometry increases rendering work: sampled software-WebGL views were roughly **59–75k submitted triangles** and **72–212 draw calls**, depending on view/interior visibility (earlier samples were around 39–40k triangles). Startup audit counted **5,451 instances across 70 instanced meshes**, not thousands of independent objects. Most repetition is still a small set of material/geometry batches; distant silhouettes have no shadows/interiors/colliders. These counters are not a controlled GPU/FPS benchmark. A denser scene is measurably heavier; no unsupported claim of unchanged performance is made.

### Remaining visual limitations

This remains deliberately stylized procedural low-poly geometry. Glass/mirrors use standard shading without real-time environmental reflections, puddles have no reflection render pass, and distant detail is a repeated panel atlas. Some material repetition and approximate box collisions remain at close range. Strong fog/darkness intentionally hide distant small detail; flashlight inspection reveals near surfaces. Only the two designated buildings have interiors, and upper floors remain scenery. No hardware performance benchmark, cross-browser matrix or subjective audio listening test was performed.


## Iteration 05 — historical campaign opening: The Interseasonal Train

> Historical report. Task 09 below replaces new-campaign residential arrival with Forest Burmaldy and introduces Druun, dialogue, combat and forest quest persistence. Legacy `chapter1` saves still open the district.

### Asset inspection and approved preparation

The existing React/TypeScript/Vite/Three architecture, collision world, controller, aimed interactions, two-can inventory, HUD, flashlight, audio manager, district and both three-floor interiors were inspected before extension. There was **no save system** and no flashlight/battery image or model. The user explicitly authorized **procedural 3D flashlight and battery pickups** instead of missing originals.

The subsequent asset commit **75b0c40** was merged from `origin/main` into the active working branch without overwriting prior work. The exact used footage is **`assets/animated/бэм_бэм_бэм.mp4`**: **1024 × 576**, **30 fps**, H.264, **28.375 s**, stereo AAC **44.1 kHz** with non-silent original audio. Frames confirm the green-screen source. The four other new footage files (`безнадёжность_или_удивлённость.mp4`, `спокойность.mp4`, `удивлённость_взгляд_вправо.mp4`, `ухмылка.mp4`) are untouched and unused, as are the earlier four clips. Fog uses the existing **`assets/static/фог.png`**, not a generated or redesigned character. Both original can images remain separate item types.

### Campaign/sequence/save architecture

`CampaignState` owns only the requested phases: **train → awakening → apartment → elevator → chapter1**. It stores milestone flags, collected starter IDs, sequence time and a single selected lift destination. `CampaignDirector` integrates these states with the existing controller, inventory, stats, flashlight, audio and renderer. Independent train/apartment scenes render through the **same first-person camera**; the original district scene is preserved as the arrival world. `InteractionTrigger` supplies reusable enabled-condition, aim, range and collision-line-of-sight checks.

Cinematic locking disables **movement input, jumping, sprinting, mouse look, ordinary E interactions, flashlight toggling and inventory use**. Master mute and Escape pause remain available. The same controller unlocks after awakening and after the lift opens; it is not replaced by a second FPS implementation. Reduced-motion preferences reduce crash/travel camera shake.

The versioned localStorage key is **`murino.campaign.v1`**. Saves occur at campaign start, scene milestones, equipment/door interactions, destination selection, chapter entry, once per active second, pause and page hide. Player snapshots include position/look, HP/stamina/exhaustion/regeneration delay, separate can counts, flashlight ownership/charge/spares/on-state, collected pickup IDs, opened doors, audio settings, and bus location/speed/occupancy/engine state. Corrupt/incompatible saves fail safely; storage failure is reported rather than preventing play. A reload continues the saved phase and never rerolls an ongoing lift trip. **New campaign** confirms reset, clears progress/supplies/world state and reloads cleanly.

### First-person train and crash

The camera starts seated on a lower bunk, looking diagonally toward the dark window with Druun on the neighboring bunk. Actual geometry includes transverse and longitudinal side berths, upper mattresses, bunk frames, open aisle, partitions, tables, textured wall/ceiling panels, window frames, gathered curtains, ladders, luggage racks, hooks, heaters, a cup and carriage lights. There is no exterior train shot, railway track or conventional journey scenery.

One HTML video element supplies **both** the `VideoTexture` and its original synchronized audio. The material performs green-dominance chroma keying, soft alpha edges and green-spill suppression at the original aspect ratio; the source MP4 is neither edited nor transcoded. Its source framing is naturally occluded by the berth edge. The Start/Continue gesture resumes the existing audio context, connects that media element once through the existing effects/master gains, and starts unmuted playback. Pause stops the element; resume seeks to the saved sequence point and retries browser playback. Video/media failure reports a retry warning and does not silently substitute another actor or skip the scene.

`CAMPAIGN_TIMING` controls the sequence: a peaceful opening allows the original clip to play, Fog appears **outside** the window around 28 s, eye beams hit around 31 s, and the crash reaction begins around 32.3 s. Two beam meshes are registered to eye positions on the original face image, with window-impact sparks, brief exterior illumination, light flicker, restrained/stronger camera shake, a sliding/falling cup and a swinging light fixture. Druun playback stops at crash onset. Darkness covers the final impact; no external or third-person shot is used.

### Awakening and furnished apartment

A separate **6.5 s first-person awakening** begins obscured and low to the floor; visibility returns, the viewpoint slowly rises/steadies, and then normal play unlocks. The apartment has a textured living room, kitchen and hall: sofa/arms/cushions, coffee and dining tables, chairs, wardrobe, cabinets/handles, shelves/books, kitchen base/upper cupboards, countertop, stove/burners, sink/tap, refrigerator, plate/cloth, skirting, ceiling fixtures, dirty windows and interactive interior doors. Procedural wood, wallpaper, fabric, concrete and tile finishes reuse the existing material/texture infrastructure. Local cold fixtures provide enough visibility before the flashlight is collected; district lighting/fog are unchanged.

An embedded carriage section with roof/window pillars, metal lower body, berth frame and torn mattress fills the damaged wall breach. Displaced furniture, plaster rubble and a fallen panel communicate the collision without destroying the whole apartment or revealing any event involving Druun after the crash.

### Starter pack and flashlight battery

Exactly **one flashlight, one spare battery, one meat can and one ordinary Вкусность** are placed in the apartment. The flashlight lies on a low cabinet, the spare on the kitchen counter, the meat can on another counter and Вкусность on the coffee table. All use aimed **E** pickups with collision occlusion; collected objects disappear and are saved. Food reuses `ItemSystem`, the original PNGs, inventory counters and **+35 HP / +45 stamina** effects. Full-stat rejection and the original consumption voice/ducking are unchanged; no arbitrary crash damage was invented.

The procedural torch and cell are actual small 3D world objects, as authorized. The torch has **one installed charged battery**. `BATTERY_CONFIG` sets capacity **100**, drain **0.24 units/s** (about **6 min 57 s** of on-time), and replacement charge **100**. Charge drains only while switched on during active gameplay, not during menus, cinematics or lift travel. At zero the light turns off; **B** consumes one spare and replaces **only a depleted cell**. **F** toggles the same existing spotlight after pickup. The HUD shows charge and spare count; save/reload and scene changes do not refill it. There is no crafting, charger or complex battery inventory.

### Apartment exit, blocked stairs and real Murino lift landings

The apartment entrance unlocks after all four starter objects have been collected (consuming a can afterward does not undo that milestone). Interior/apartment doors reuse `DoorSystem` and the supplied opening recording. Both visible stair routes on the landing have real treads, rails and **solid wardrobe/garbage/rubble blockages**; neither is a route forward.

Approach the lift call button and press **E**, walk into the opening cabin, aim at the interior controls and press **E** to travel. The cabin has a floor, walls, ceiling light, rails, control buttons, floor indicators and physical sliding doors. Doors close before travel; a short enclosed first-person ride with subtle motion/display change precedes opening at the destination. A brief obscured scene swap occurs only while the doors are shut, never as an unexplained exposed teleport.

The destination is selected **once per trip** from the **six implemented floors: 7А/1–3 and 9Б/1–3**, and saved immediately. Small lift annex landings connect through real centered facade portals into the existing corridors, with physical floor/side/back/ceiling geometry. Ground-floor rear passages remain open so the original exterior entrances remain accessible. No fourth floor or roof destination was invented. After opening, control returns with the same supplies/stats/charge; the existing Murino OST begins, and the existing district/bus/free exploration is available. No further story event is added.

### Task 05 validation and limitations

- **83/83 automated tests pass**, including campaign phase order/milestones, valid/stable destinations, corrupt/storage-failure handling, full player-save parsing, inventory/stat/battery round trips, battery depletion/replacement, reusable trigger occlusion, furniture/wreck presence, continuous apartment/landing walking routes, physical stair blockages, cinematic mouse/key locking and campaign OST gating while retaining effects/voice ducking. All previous district/stairs/bus/visual/audio regressions remain covered.
- Headless Chromium integration exercised the original **unmuted** 1024 × 576 MP4 in an attached audio graph, chroma-key screenshots, locked input, Fog/beam/crash states, video stop, awakening unlock, aimed E collection of all four items, B replacement, opening sound, call/boarding/closing/travel/opening, chapter arrival and reload with identical inventory/charge/destination. Cinematic time was controlled in tests to inspect stages reliably under software rendering; this was not a subjective audio listening test.
- A separate reload check resumed **mid-trip** with the same destination, non-full HP/stamina and partial charge. Physical collision-walking checks exited **all six** arrival cabins into their actual corridor floors. The menu's **New campaign** confirmation/reset was verified to clear saved supplies/phase/destination rather than restore old equipment.
- District browser regression rechecked real WAV buffers, bus start/drive/brake/reverse-state/ignition/exit guards, safe exit, a six-waypoint driving circuit with **zero collisions**, both building-door sounds, locked upper-door silence, lazy interiors and unchanged player systems. **No console/page errors** were captured in the successful scripts. An already-open arrival entrance correctly has no second open event.
- `npm run build` and `git diff --check` pass. No new npm/runtime dependencies. JS is approximately **855 kB minified / 246 kB gzip**; Vite's pre-existing bundle-size advisory remains. Only the active scene is rendered; repeated procedural geometry remains instanced. Additional prologue scenes/media and arrival cabins increase startup memory, with no hardware FPS claim.
- **Missing optional recordings:** no train ambience, laser/impact/metal-crash or elevator-travel recording was supplied. These events are visually represented and intentionally have **no invented/substituted recording**. The bus motor was not reused as a train sound. Existing original music, voice, engine and building-door sounds remain intact.
- Deliberate limits: desktop pointer-lock/WebGL and browser H.264/AAC playback are required; saves are local to this browser/origin, not cloud/cross-device. A running saved engine resumes its state, while an interrupted engine-start restarts the short startup phase. There are no future chapters, dialogue, enemies, combat, new lore or explanation of Fog's motive/Druun's fate. Art remains moderately detailed procedural low-poly, with no full cross-browser/hardware matrix performed.


## Task 09 — historical Forest Burmaldy and permanent Druun companion

> Historical report. Task 10 below supersedes the character body/audio treatment, 3D mushrooms, instant healing, surface quality and cache presentation described here.

### Reference and source audit

Fetched/merged `origin/main` through **b6158db**, then read **the whole latest `Сюжет.md`**, headed «Лес Бурмалды: сюжет первого этажа», before implementation. The task supplies the binding choices where the document labels proposals: crowbar only, three defense waves, exact three mushroom effects, companion waiting at the hammam, and no designed next destination. No external lore was used. The upstream removal of the old watermarked walk clip was compensated by restoring its original bytes; unused footage remains available and untouched.

Original assets used:

- `assets/animated/ходьба(звук убрать).mp4`: latest full-body green-screen walk, **1.167s** video, looped while distance-based scripted movement progresses. Not the train singing clip.
- `assets/animated/спокойность.mp4`: **11.567s** calm/idle green-screen footage. This supplied source is a head/shoulder crop, **not a full-body idle**. A simple dark clothed 3D support beneath the original portrait grounds the idle character; the walk uses the actual full-body source. No generated replacement image or video.
- `assets/animated/дод_говорит(звук убрать).mp4`: **5.3s**, original Dodd portrait. A seated support grounds the cropped source. Dodd and the rabbit never participate in combat.
- `assets/static/заяц_бурмалдаец.png`, all three original Shlyapnost PNGs (including the source spelling `шляпа_вселенусовая.png`), `чекушка.png`, existing Fog PNG and original can images.
- **`assets/sounds/дод_байка_1.wav` (8.829s), `_2.wav` (8.333s), `_3.wav` (9.822s)**, mono 44.1kHz, assigned in order to the three exact task/document rumors. Real media completion drives the subtitles and heard-state, with one narrative playback/lock at a time and existing OST ducking. Pause/resume stops/resumes the same element. Completed rumors do not replay on subsequent E interactions or reload.
- The newly supplied `диалог_1.wav` was audited but is **not used**: Ч's requested post-crash line is exact **subtitle-only**, without generated TTS. Dodd's incidental source track is muted so only the supplied rumor recordings speak; calm incidental audio is not treated as new dialogue. Despite the walk filename's «звук убрать» note, the explicit Task 09 requirement takes precedence: its non-silent original audio runs from the same unmuted walk video through the existing effects bus (gain 0.35), synchronized with the image and paused on idle. The train retains its original synchronized unmuted MP4 sound. The secret distant «Бэм» uses a short playback of that same original source, never a substitute recording.

### Dialogue, companion and controls

`VideoCharacter` owns the original MP4 elements/textures, shared chroma shader, billboard orientation, switching, pause and cleanup. The train now reuses the same chroma material factory. `ScriptedPath` advances by distance through authored corners with a cursor. One director-owned companion root is reparented between scenes; there is no companion respawn on transition. `ForestSave` persists its mode and position. An interrupted apartment walk reloads to a safe waiting checkpoint rather than leaving inputs locked.

Druun is present during awakening and immediately afterward. Aimed, line-of-sight E interaction starts the exact Ч line in **three subtitle segments / 16s**. It does not auto-start. `DialogueSequence` plus the existing controller lock blocks movement, sprint, jump, mouse look, ordinary interaction, item use and combat until finished. The first-person viewpoint remains Ч's. Doors open for Druun's authored apartment/hall/landing route, the cabin opens, and the walk transitions to calm idle in the lift. Player controls return; the four original starter pickups are still required to travel. The departure has closing/travel/opening phases with the scene swap hidden by closed doors/blackout.

Arrival opens into real forest geometry. Ч and Druun step outside in first person; the cabin closes and visually descends, leaving a physical blocked return and no usable call interaction. Druun walks to the hammam and waits there, accepts the gathered heating resources / special branch bundle, and remains interactable. After **both components**, E at Druun initiates reunion. He walks the east-side forest route toward the freight panel, waiting when Ч falls too far behind rather than implementing autonomous AI. He monitors the panel during defense, walks into the cabin afterward and departs with Ч. Dodd remains at the hammam.

### Connected forest and quest

`ForestLayout` builds a roughly **144 × 161m** bounded explorable forest with broad clearings and a looped route graph, rather than a chain of walled corridors. Arrival is south; the central hammam branches west to the locked utility shed and Foggy Lowland/button, and east to the fallen lattice tower/panel/fuse. Both northern routes meet at the freight clearing. Side paths reach the rabbit cache and strange clearing/window. Direction signs, landmark silhouettes and glowing mushrooms support navigation without feeding the rabbit.

Repeating tall trunks and irregular branch whorls are instanced (**1,508 trees** in the deterministic current layout). Procedural world-scale forest litter/earth/path/bark/stone textures, low vegetation, fallen wood, rocks, old crates and structures replace blank surfaces. Tree/structure bounds, major furnishings, doors and lift leaves have collisions. Small vegetation and scattered nonessential decoration are non-solid. The hammam has tiled/stone floors and walls, benches, stove/chimney, water vessels, ceiling fixtures and animated steam instances; lighting changes from cold to warm only locally. The shed has shelving, containers and hanging tool shapes; its physical door requires Dodd's key.

Main sequence:

1. Explore / notice the non-hostile **Заяц Бурмалдаец** with the flashlight. His authored, smooth moving route leads to the hammam. He is not Пакость.
2. E at Dodd gives **UI task instructions**, not invented spoken lore. Gather three unique world firewood bundles and water; E at the stove (or hand resources to Druun) heats the hammam permanently.
3. Rest: configurable **45 HP / 70 stamina**, ten-second reuse cooldown; delivering the optional special branches adds 20 HP to subsequent rests. The hammam is safe from Fog attacks. Talk after the first rest to receive the shed key and component objective. Rumors are subsequent optional E conversations.
4. Open shed, pick up the crowbar. **3** equips it; **left mouse** swings. The first single Fog is triggered on returning along the shed path; designated distant encounters enable only after that first fight.
5. Collect the physical call button in the lowland and use the crowbar to open the tower's panel for its physical fuse. They are tracked independently and support either order.
6. Return to Druun, travel to the freight clearing, install both components at the panel. Three finite waves of **1 / 2 / 3** Fogs with configurable gaps; existing exploration encounters are retired when defense starts, so an unseen enemy elsewhere cannot stall the final waves. HUD reports wave/enemies/objective.
7. After all waves, doors open; a friendly rabbit provides a Golden mushroom in the cabin. Enter and interact with the single unnumbered button. Doors close, subtle first-person travel and blackout finish the level; completion is saved. **No subsequent world, button number or future event is created.** Escape remains available at the endpoint.

### Combat and forest inventory

`FogCombat` owns original-Fog billboards, warning eye lights, aimed beam meshes, pursuit within valid collision space, reserved medium prop lifting, arcing swept-collision projectiles and the first-person crowbar. A laser has **1.5s warning**, object throws **1.8s visible lift/warning**; both lock a target position before firing, allowing dodge. Default damage is 16/20. The crowbar has **0.65s cooldown, timed hit at the swing contact, 2.9m reach** and line-of-sight/cone checks. Three ordinary crowbar hits disperse a Fog, non-graphically. Suspended objects require an actual crowbar strike to reflect and deal one hit. **The flashlight has no combat pathway or effect whatsoever.** Safe-zone checks prevent incoming damage in/around the hammam. Zero HP returns the player to a recoverable hammam checkpoint and resets transient attacks, not campaign progress.

Forest inventory lives in the persistent forest state, alongside (not replacing) the existing two-can inventory and battery. Чекушки collect/count but have **no invented effect** (`chequshkaEffect: null`). Three distinct 3D mushroom models and the supplied inventory icons:

- Ordinary / **4**: 2 HP/s, 10s, at most 20 HP; damage interrupts. Eight possible regular/cache spawns.
- Golden / **5**: next laser/object hit reduced by 50%, expires at 30s, one hit. Path spawn, guaranteed pre-final spawn, plus friendly farewell spawn.
- Universal / **6**: 30s window, suspends one incoming object, not lasers. Hit it with the crowbar within the suspension window to return one crowbar hit. One hidden and one secret spawn.
- Only one active mushroom effect; attempting another does not consume it. Golden/Universal world pickups and activation are unavailable before crowbar acquisition. HUD shows quantities/effect time; values are centralized in `FOREST_CONFIG`.

Optional feeding removes exactly one ordinary tasty item/can without consuming it as a player buff. Friendship unlocks the rabbit cache (battery + two Ordinary mushrooms), and guidance into the lowland; no mandatory gate depends on friendship. Optional branch bundle/delivery, variety collection/recipe discovery flag (no invented potion balance), strange clearing supplies and distant original «Бэм», upward-flashlight window discovery, and rare nonattacking lowland eyes are persisted separately. The final rabbit Golden pickup is optional.

### Save compatibility and menu integration

The existing `murino.campaign.v1` envelope gains a validated optional `forest` payload; old saves receive defaults. Legacy `chapter1` saves still load the existing residential district and all bus/door/player snapshots. New campaigns use the fixed **`destination: forest`**, not a random residential floor. Fields persist introduction, companion mode/position, arrival timing, resources/unique pickups, hammam/rest/key/shed, heard rumors, friendship/rabbit location, secrets/varieties, crowbar/equipment, first fight, both parts, active mushroom/counts, wave/gap/enemy HP and completion/departure. Reload restores enemy HP/wave while restarting attack warnings (not an unavoidable mid-laser hit); thrown transient props are discarded safely. No duplicate companion or unique-item respawn.

There was **no dedicated dynamic main-menu scene system** to extend. The existing menu remains the same UI over the active scene, now with forest title/copy/location information. Campaign `phase: forest` / quest/completed state is available for a future dedicated menu background. No second menu system or invented cosmic/forest cutscene was added.

### Verification and honest limits

- `npm test`: **100/100** pass. Seventeen new tests cover exact dialogue, three rumors, unique resource pickups, heat/consumption, all effect limits/interruptions/stacking, order-independent components, corrupted/legacy save restoration, interrupted companion checkpoints, authored route motion, dialogue completion/cancel, food sharing and forest route graph connectivity. Existing controller/audio/bus/district tests remain.
- `npm run build`: TypeScript + production Vite build pass. Approximately **916kB JS / 265kB gzip**; existing chunk-size advisory remains. No new dependencies.
- Headless Chromium full accelerated campaign: original train MP4/audio and Fog/crash, cinematic input lock, awakening, all four real E pickups, exact post-crash subtitles, walking/idle transition and unlock, physical lift travel/forest arrival, rabbit feeding, Dodd/resources/heat/rest/key, **all three actual rumor recordings to their media end**, shed/crowbar, first Fog killed through actual mouse attacks, button/panel/fuse, reunion route, panel installation, **all three waves killed using actual crowbar input**, departure/completion and reload. **No console/page errors.** The final streamlined full rerun exited normally with every assertion passing.
- Separate browser checkpoints preserved **HP77, charge48, active Golden 17s, unique items and exactly one Druun**; Universal suspended/consumed/returned an object for exactly one hit; real stationary-player laser + thrown-object attacks reduced HP by **16+20**; active wave2 reloaded with enemy HP2 and unlocked controls. Collision sampling found no main-path blockage beyond the **intentionally sealed departed arrival cabin**; the shed entry is separately door-gated. Screenshots inspected apartment/dialogue, original media, forest, hammam, tower, combat and lifts.
- Legacy district/browser regression: bus enter/engine/drive/brake/ignition/exit guard, six-waypoint route **zero collisions**, safe exit, both doors/opening audio, locked-door silence, interiors/stats, **no errors**.
- Limits: art is still procedural low-poly, and source idle/Dodd clips are cropped portraits with simple supporting body geometry, not rigged full-body idle animations. Visual polish and long-session combat/pacing need human playtesting; **60–80 minute pacing, hardware FPS, subjective listening and cross-browser compatibility are not claimed**. Browser checks use software WebGL, controlled time and positioned interactions, not a real-time no-assistance playthrough. Roughly 1.5k instanced trees / 2k colliders and simultaneously constructed legacy/prologue/forest scenes increase startup/memory/render cost; no unsupported unchanged-performance claim.
- **Missing appropriate recordings:** no dedicated crowbar impact/swing, Fog telekinesis/laser, forest ambience or slow noisy freight-lift sound was supplied. These cues are visual/HUD only, **not synthesized and not substituted with bus/door/other unrelated recordings**. Existing OST, consume voice/ducking, door and vehicle audio roles remain intact. The next destination and Chequshka balancing remain deliberately undefined. Saves remain local to this browser/origin.


## Task 10 — current Forest Burmaldy visual overhaul

### Reference, assets and scope

Read the latest **entire `Сюжет.md`** again before editing. Inspected the existing scene/layout, collision geometry, world UV hooks, footage/chroma materials, combat/quest state, original billboard/item system, saves, HUD and all audio. No pre-existing achievement subsystem existed. Fetched and merged the asset-only **`7e1d0d9`** update into the existing working branch. It adds **`assets/sounds/звук_монтировки.wav`** (mono 44.1kHz, **0.731s**) and **`assets/sounds/урон_по_ч.wav`** (stereo 44.1kHz, **5.851s**); its corrected Dodd rumor files are preserved exactly as supplied. No asset was resynthesized, transcoded or manually replaced. The story, route graph, enemy/weapon roster, main quest, mushroom effects and existing saves remain intact.

### Materials, UVs and modeled environment

`ForestPalette` shares small **512px CanvasTexture albedo and roughness maps** by physical surface type. These are structured material drawings rather than noise-only coloration: grain/plank seams/nails/knots, branching bark fissures, chipped painted metal with rust runs and scratches, worn concrete cracks, varied individual ceramic tiles with dark grout/bevel edges, moss patches, leaf litter, twigs and muddy wheel ruts. Albedo also provides modest bump relief. `configureWorldSurface` now projects **roughness and bump in the same meter-scale coordinates as albedo**, including instanced geometry; large walls/ground no longer stretch one UV tile over the whole object. Tile size is approximately **0.5m**, with a clear floor grid.

Broad forest paths keep the same routes but use irregular alpha-feathered shoulders against littered soil. Cold fog and district exposure are unchanged; the forest has not been globally brightened. Vegetation now has three trunk/bough variations, uneven bark silhouettes, exposed tapering roots, small branches, alpha-cut needle fans, cut-ended fallen logs, mapped irregular stones and varied ground clusters. Repeating trunks/roots/branches/crowns and fallen timber are instanced. A fog-distance visibility set limits tree submission beyond ~68m and refreshes only after moving 8m; distant geometry is already strongly obscured by the existing fog. Main routes and pickup approaches remain reserved from major obstacles.

`ForestModels` adds batched details inside existing footprints: hammam entrance stonework, dado/plinth trims, stove frame, rivets, cooling slots, heating-stone tray, pipework, valves and lamp guards; shed timber seams/framing, shelf brackets, crate bands and hanging tool silhouettes; tower braces/joints/cable; freight-shaft lattice, winch drum, guide structure, sill tread, exterior cabin ribs/service louvers and fasteners. Original lift sliding doors, travel and collisions remain. Palette materials are also used on the forest lift cabin, crowbar, throw props and firewood bundles instead of their old flat paint.

`IndustrialCabinet` replaces the tower's old block with an enclosure, framed sides/back, mount ears/screws, hinges, handle, warning plate, wiring and three ceramic fuse holders. The door rotates visibly after the original crowbar interaction, exposing its actual interior. Cabinet collision is split into real back/side surfaces so the fuse is visible/collectible inside the opening. The freight panel uses the same reusable model and opens when installed. Fixed fittings are batched separately from the animated hinge.

The Easter egg window is now **only an unsupported frame/glass/light assembly**; the wall/facade and its collider were removed.

### Corrected character footage and sprite collectibles

- **Druun walk is completely silent**: `muted: true`, and **no media audio source is created or connected** for it. The original MP4 image and its crop are untouched. Other music, effects and dialogue remain on their existing buses.
- Procedural torsos, arms, shoes and legs under **both Druun and Dodd are completely removed**. Their natural head/upper-body video crops are intentional. `VideoCharacter` contains only its original video planes, preserves aspect/chroma transparency and pauses inactive clips. Intentional play/pause `AbortError` rejections are ignored (not shown as false autoplay warnings); concurrent play requests are deduplicated.
- **All 13 mushroom pickups are 2D planes**, made by one `BillboardCollectible` component with original transparent PNGs. Aspect ratio is exact; the lowest opaque pixel is ground-anchored, and rotation changes only about Y. Modest emissive readability still participates in scene fog. Image loading/alpha scan is shared once per URL, with reference-counted disposal even if loading finishes after scene teardown. There are **no 3D mushroom substitutes**. Existing counts, rarity, crowbar gates and all three effects are unchanged.

### Rabbit cache, rest and supplies

The same optional cache IDs/contents move off the main path to **(-21, 19)**, hidden in a screened soil depression. `BuriedCache` adds a low earth mound, leaf/fern cover and partly buried material. The friendly rabbit follows a short authored approach, stops and performs a restrained leaning/pawing motion of the **original rabbit representation** while soil clods/leaf flakes move and the mound clears over **4.5s**. Pickups cannot be collected before uncovering. Dig progress is saved; interrupted digging resumes. Previously discovered caches migrate as already uncovered, and previously collected contents do not respawn.

Burmaldenie now runs through **`RestSequence`**, not an instant heal: **12s total**, 2s settling, 8s gradual recovery, 2s return. Aimed E at the bench (and the legacy heated-stove interaction) smoothly moves Ч's first-person camera into a comfortable position, locks ordinary controls and shows a small recovery line. Steam becomes more active, local warm lighting subtly increases and OST is gently attenuated. Recovery totals remain **45 HP / 70 stamina**, with the existing **+20 HP** branch bonus; values/duration are configurable in `REST_CONFIG`. No overlapping rest is allowed. The original pose returns and controls unlock. Pause interrupts safely, keeping only recovery already received; reload never restores a resting input lock. First-rest quest progress is committed only on completion. Steam is now a bounded set of soft alpha wisps instead of opaque-looking bubble spheres.

Exactly **one extra meat can and one ordinary tasty can** sit on the utility-shed shelving, using the original PNGs and existing `ItemSystem` / E interaction. Their unique keys (`forest-shed-meat`, `forest-shed-vkusnost`) join the existing save snapshot; they are optional and do not duplicate apartment starters.

### Fog presentation and combat audio

Combat rules/timing/damage are unchanged: crowbar only, no flashlight effect, fair laser/object warnings, medium props only, hammam safety, one Universal reflection and finite final waves. Added original-Fog appearance fade and hit flash, small additive eye halos, paired eye beams with a white core/soft sheath, a static-surface impact ray for sparks/flash, a bounded **96-particle** pool and **one non-shadowed transient light**. Nearby impacts give tiny reduced-motion-aware camera feedback, not a fullscreen overlay. Telekinetic props visibly rise, carry a restrained animated field, pause into the existing aim/throw cadence, arc and release dust on impact; fields clear on cancel, death or transient reset. The existing dodge windows and HP calculations are not driven by the VFX.

`звук_монтировки.wav` has a strong initial transient and decay, so it is treated conservatively as a **metal impact**, played at swing contact only when hitting a Fog, reflecting a suspended object, or contacting a nearby solid surface—not on an empty swing or held mouse button. `урон_по_ч.wav` is triggered by a `PlayerStats.onDamage` event **only when HP actually decreases**. Zero/invalid/fully prevented damage, healing, restoring a save and missed attacks do not trigger it. AudioManager owns at most one live one-shot per category, uses restrained gain (**0.60 crowbar / 0.55 damage**) through the existing effects slider, and never restarts or interrupts OST. The full original recordings are retained; additional rapid events do not stack copies. Existing voice ducking, door, bus and train audio roles remain.

### Easter egg achievements and persistence

`Achievements` adds four distinct records with title, description, icon and timestamp: **Заячий тайник, Окно среди деревьев, Дальнее «Бэм», Два огонька**. Discoveries use a central idempotent unlock method. A separate **`murino.achievements.v1`** local history persists across reload/new campaigns; the campaign's existing secret flags remain intact. Old discoveries migrate **silently** (legacy timestamp is the migration time), not as repeated notifications. New achievements queue one five-second notification at the lower right with heading, icon, description and entrance/dismissal animation; it cannot take input or cover the crosshair. No unrelated achievement sound was substituted.

The existing campaign save key/version stays compatible. Added cache timing and shed item keys do not reset quests, inventory, HP/stamina, batteries, companion or waves. Rest is deliberately transient and cannot reload into a control lock. Achievement history is optional and never prevents a campaign loading if storage is unavailable/corrupt.

### Verification, performance and limits

- **114/114 automated tests pass**: previous 100 plus achievement identity/idempotence/timestamps/migration/queue/corruption, gradual rest/totals/return/interruption, actual HP-loss events, aligned shader maps, silent original-crop footage, billboard-only mushrooms, cache migration, unsupported window, combat audio non-overlap/music continuity and nearest-surface impact rays.
- **TypeScript + production build pass**, `git diff --check` clean, no new dependencies. Current JS approximately **946kB / 275kB gzip**; the pre-existing Vite chunk-size advisory remains.
- Full accelerated browser campaign again passed train/crash/awakening, silent walk/correct crops, apartment equipment, arrival, resources/heating, **gradual first-person rest and control return**, all three real Dodd recordings, key/shed/crowbar, both components, reunion, three actual melee-cleared waves, departure and completion reload. **No console/page errors.**
- Separate browser polish checks passed both optional shed E pickups; real rabbit approach/dig with **1.9s partial-progress reload**, completed uncovering and all three original cache contents; interrupted rest/control return; **all 13 original-aspect single-plane mushroom meshes**; visible hinged cabinet and fuse collection; original combat one-shots (no overlap, stable music); laser/telekinesis shader compilation; all four actual discovery triggers; persistent achievements without reload toast; and no duplicate shed supplies. Visual screenshots covered forest/paths, hammam/floor, cabinet closed/open, tower, freight cabin, cache, floating window and combat VFX. The late media-pause correction handles an observed harmless but misleading AbortError warning.
- Legacy district regression again passed bus entry/start/drive/ignition/exit guards, a six-waypoint circuit **with zero collisions**, safe exit, building-door audio, locked-door silence and unchanged stats/interiors; **no errors**. Main forest route sampling found only the intentionally sealed departed arrival doorway, not newly blocked paths.
- Approximately **1,502 deterministic trees**, instanced repeating details, shared small maps, distance-limited foliage submission, batched cabinet fittings and fallen logs, bounded particles and no new shadow maps. Before distance limiting one software-rendered view submitted ~737k triangles; sampled limited views were ~318–386k. Draw calls remain view-dependent and can reach a few hundred around detailed structures. These are renderer counters, **not hardware FPS claims**. Headless software-WebGL screenshots at higher resolutions were slow and required smaller test render sizes; additional visual detail is not free.
- Remaining limits: stylized procedural art and approximate static collision bounds, not photogrammetry, rigged actors, physically simulated foliage, volumetric steam or real-time glass reflections. Fog/darkness intentionally obscure distant detail. There is **no supplied dedicated hammam/steam ambience or achievement jingle**: rest emphasizes visual steam/warmth and attenuates music, without synthesizing or substituting unrelated sound. No hardware/cross-browser FPS matrix, subjective listening test or 60–80-minute pacing claim. Saves/achievements remain browser/origin local.


## Task 12 — current combat, footage and optional progression

See **[TASK12_REPORT.md](TASK12_REPORT.md)** for the current Russian completion report, exact reward/condition/save table, footage root-cause evidence, browser checks and remaining limitations. Design reference: **[les_burmaldi_story_v2.md](les_burmaldi_story_v2.md)** (v2.0, upstream `e8903d1`), read in full. This section supersedes Task 10's undefined Chequshka effect and unchanged-combat description.

- Chroma footage now uses depth-writing cutouts, real metadata aspect ratio and parent-space-correct cylindrical facing; the train retains its fixed authored orientation. No new bodies, cropping, silent static replacements or global depth/culling bypass.
- Four Fog preferences; charged/burst/scanning eye lasers; position-aware medium prop throws; cover collisions, melee stagger, three-nearest active limit and a fair serialized attack director. HP remains three. Three finite final waves plus a recoverable panel fault.
- Compact optional pump bay/drain shortcut, physical cable cart, courier alcove with crowbar boards/steps/return, Fog clearing, two outside-base encounters, rabbit shortcut/mark, combined-clue niche and two observation secrets.
- Persistent hammam, supply pouch, crowbar grip, flashlight efficiency and infusion recipe; original inventory/save/interaction systems reused. **7** drinks a Chequshka (+30 stamina), **8** drinks a brewed infusion (+25 HP / +30 stamina), **J** opens the field journal (Esc for scrolling while paused). Normal food shows the pouch-adjusted benefit.
- **132/132 tests**, build and diff-check pass. Accelerated full-route and no-optional-upgrades completion/reload, optional rewards/death/reload, attack evasion/cover/fairness and multi-angle footage render checks passed without console/page errors. No natural 40–60-minute or hardware-FPS claim. Dedicated new attack-warning audio is not supplied; those cues are visual/textual, while original sound roles remain untouched.


## Train addendum — Druun fright reaction

Uses the original **`assets/animated/испуганность.mp4`** from upstream **`d393d25`** (576×1024, ~7.13s). Exactly when the train Fog appears (`CAMPAIGN_TIMING.fog`, 28s), singing pauses and the seated Druun switches to the new original chroma footage and its own audio. Its portrait aspect/green margins are preserved, with an individually registered scale/pivot at the same berth; no crop or artificial body. Only one of the two media sources plays. Pause/Resume and loading a checkpoint inside the reaction seek to `elapsed − fog`; both sources stop on the original crash timing and are disposed on teardown. The original Fog/laser/crash/awakening timeline is unchanged.

Validation: **133/133 tests**, TypeScript/production build and diff-check pass. Browser confirmed switch at 28.01s, old clip paused/hidden, new clip playing/visible, correct 576×1024 metadata, pause/resume, checkpoint reload at 29.2s, crash stop and awakening transition; no console/page errors. Actual train screenshot inspected.


## Task 13 v2.1 — expanded main route, minimap and optional pet

See **[TASK13_REPORT.md](TASK13_REPORT.md)** for the 20-part Russian implementation/acceptance report. This supersedes Task 12's three-HP combat and optional-only pump/cart description.

- Geometric terrain/path cutouts remove coplanar building floors. The hammam now has a detached log bathhouse shell, pitched roof, framed windows, porch and chimney; original interior actions remain. Location-name world signs are removed.
- Connected greenhouse, service grounds and a 4.4m ravine add mandatory infrastructure stages. Button and fuse remain obtainable in either order. Pump belt/irrigation, service relays, a physically W-pushed bridge winch and far-bank power feed the component branches; cable-cart connection is required before the finite final defense.
- The persistent discovery-based minimap shows the player/facing, known landmarks/shortcuts and an approximate quest area, without secret/enemy GPS markers.
- Rabbit taming is separate and optional: first ordinary food + meeting Dod → original recorded clue → Sweet Root in the greenhouse → give it to the rabbit. No cache requirement. Hungry pets still follow; food/ordinary/golden mushrooms restore satiety. Modest occasional help, retreat and dialogue waiting are implemented.
- Fresh Fogs need 5–7 normal crowbar hits. Body-volume/swept collision, fixed substeps, finite sight memory, anti-stunlock interruption resistance and late double-throws supplement the existing profiles/director. Original flashlight and safe-bath rules remain.
- The original post-crash Druun recording drives subtitles/completion, pause and saved playback position. Dod clips have individual gains; voice music duck is 0.55 rather than 0.16. Druun walking stays silent.
- **147/147 Node tests**, production build and diff check pass. Five repeatable browser scenarios pass; the final physical bridge-push/main/departure scenario was rerun after the last mechanism adjustment. These tests accelerate health/stamina and portions of travel; they are not a natural-duration or hardware-FPS benchmark.
- **Not fully accepted:** natural 40–60-minute pacing, a continuous non-accelerated balance run, final environmental density and subjective listening still need validation. Do not read this implementation as proof of those criteria.

Browser regression tests (development-only response instrumentation, no production debug global):

```sh
npx playwright install chromium
npm run test:browser
# Optional: PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/path/to/chromium npm run test:browser
```

## Сенсорное управление

На телефонах и планшетах с основным сенсорным указателем панель появляется после
входа в игру; на ПК с мышью она скрыта. Захват мыши на мобильных не требуется.

- Левый стик — движение; свайп в правой области над кнопками — обзор.
- «Бег», «Прыжок», «Присед» и «Дейст.» работают при удержании.
- «Огонь» — обычная атака; «Заряд» — удержать и отпустить для мощного выстрела.
- Предметы выбираются в нижнем хотбаре; расходники используются отдельной кнопкой
  «Использовать». «Действия ···» открывает перезарядку/мотор, карту, журнал и звук.
  Доступность предметов по-прежнему определяется прогрессом.
- «Ⅱ» — пауза. При сворачивании страницы/потере фокуса игра ставится на паузу,
  удерживаемые действия сбрасываются. В сюжетных сценах остаётся только пауза;
  при захвате существом Светофора доступны кнопки освобождения (действие/огонь).

Поддерживаются одновременные касания (движение + обзор + огонь), вертикальный и
горизонтальный экран. Для удобства рекомендуется горизонтальное положение.
Это поддержка ввода, не отдельный облегчённый графический режим: производительность
зависит от устройства и поддержки WebGL.

## Полный экран

В главном меню и меню паузы есть кнопка **«На весь экран»**. В полноэкранном режиме
она меняется на **«Выйти из полного экрана»**. Переключение не начинает игру и не
снимает паузу. Поддерживаются стандартный Fullscreen API и WebKit-вариант Safari.
Если браузер или политика встраивания запрещают полный экран, меню сообщает об этом;
на устройствах без поддержки кнопка отключена. Поддержка зависит от браузера/ОС.


## Единый хотбар и адаптивный HUD

Один ряд слотов заменяет отдельные панели оружия, консервов и Шляпностей на ПК и
мобильных устройствах. Состав проецируется из **существующих** Inventory, сохранений
этажей и FlashlightBattery: нового инвентаря, копий количеств и формата сохранений нет.

- Колесо выбирает доступные слоты без использования предметов. Направление и защита
  от слишком частого переключения сохранены; пустые расходники пропускаются. Оружие
  экипируется существующим методом соответствующего этажа. Клавиши `1–9`, `0`, `F`,
  `B`, `R` и действия мыши не переназначены. Выбор расходника не расходует его и не
  заменяет механику текущего оружия: на ПК используйте прежнюю клавишу предмета.
- На мобильном касание слота только выбирает предмет. Для расходника/фонаря/батареи
  нажмите отдельную кнопку **«Использовать»**. Огонь и заряд — прежние действия оружия.
- Количества — `67x`, энергия и топливо — в слоте, белые рамки клавиш — только на ПК.
  Плавная рамка выбора учитывает `prefers-reduced-motion`. Слоты не мельчают до
  нечитаемого размера: длинный ряд прокручивается горизонтально, выбранная клетка
  автоматически остаётся в видимой части при переключении и повороте устройства.
- HP/стамина/батарея отделены от мини-карты. Кнопки и джойстик стоят **над** полосой
  слотов. Подсказки, диалоги, награды и процесс восстановления используют общую
  область сообщений, а не несколько накладывающихся панелей.
- Перегрев, заряд выстрела, станция, прогрев корабля, корпус/волна, Страж и важные
  отметки Светофора сохранены в компактных контекстных индикаторах.
- Мобильная раскладка использует `100dvh` и `safe-area-inset-*`; прежний `min-height:
  420px`, обрезавший короткие landscape-экраны, убран. Кнопки действий имеют реальные
  размеры не менее 44px; раскладка перестраивается между portrait/landscape.

Иконки в `assets/hotbar` имеют общий прозрачный холст 256×256. Оружие, фонарь и
батарея отрендерены из реальных моделей сцены; консервы, Шляпности и чекушка — из
оригинального PNG-арта. Иконка абстрактного настоя использует силуэт игровой бутылки
с отдельной травяной цветовой обработкой. Геометрия и исходный арт игры не изменены.
Для воспроизведения иконок запустите dev-сервер и `node scripts/render-hotbar-icons.mjs`
(нужен Chromium Playwright, либо `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`).

Детали приёмки и ограничения: [reports/hotbar/README.md](reports/hotbar/README.md).
