# МУРИНО — Courtyard 01

A small, playable first-person Murino courtyard prototype. Map, movement, atmosphere, and static cutouts only. No combat, quests, dialogue, inventory, AI, multiplayer, story progression, or animated footage.

## Run

Requires **Node.js 20.19+ or 22.12+** and npm. The lockfile is included.

```sh
npm ci
npm run dev
```

Open the Vite URL (normally `http://localhost:5173`). Click **Enter courtyard** to capture the mouse. The server binds to `0.0.0.0` and permits Arena's `.e2b.app` preview hosts. If an embedded preview blocks pointer lock, open the preview in a separate browser tab.

```sh
npm test          # collision, controller, and camera-effects regression tests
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
| Esc | Release the mouse and pause |

Click **Resume walk** to continue at the same position. Losing focus clears held keys. The system's `prefers-reduced-motion` setting disables camera bob, landing dip, and sprint FOV changes. There is no sound in this prototype.

## The courtyard

- Four large precast-panel apartment slabs around an approximately 77 × 72 m interior.
- Gray facades, panel seams, window frames, occasional balconies, porches, address plates, and a Murino street sign.
- Access roads, parking markings, sidewalks with low step-up curbs, fenced lawns and open paths.
- Rusty static swings, sandpit, climbing bar, benches, bins, utility cabin, bare trees, streetlights, puddle-like surfaces, dumpster, and parked cars.
- Distance fog, cold hemisphere/directional lighting, a procedural overcast sky, restrained vignette/grain, and cached static shadows.
- Solid ground, static box collisions, gravity, jumping, sprinting, slight movement inertia, modest walk/sprint bob, and bounded landing feedback.

The environment is procedural geometry and canvas-generated textures; no remote assets, fonts, services, or postprocessing dependencies are required. Repeated geometry is instanced. Shadows render once for the static environment, device pixel ratio is capped at 1.7, and physics uses small substeps with an additional anti-tunneling subdivision.

## Original assets

The repository initially contained only `assets/` and `.gitattributes`, with no framework, package manager configuration, tests, or application code. It contained six RGBA PNGs and four MP4s. The application was initialized with the requested **React + TypeScript + Vite + Three.js**, using npm.

Used **without modifying the source files**:

| Asset | Source dimensions | Placement |
| --- | --- | --- |
| `assets/static/артур.png` | 1084 × 1273 | Beside the eastern benches |
| `assets/static/мытя.png` | 1084 × 1024 | Near the western courtyard path |

The cutouts retain their original transparency and aspect ratios. A reusable billboard system rotates them around Y to face the camera. It reads the alpha channel to anchor the lowest visible pixel to the ground **without cropping the image**. These source images are bust/object cutouts, not full-body people; their original framing is deliberately retained.

Other existing PNGs (`фог.png`, `чекушка.png`, `шляпа_золотая.png`, `шляпа_обычная.png`) remain untouched and unused. `фог.png` is a face cutout, not a fog texture; atmosphere is implemented in Three.js. All four MP4s under `assets/animated/` are untouched and intentionally unused.

## Code layout

```text
src/
  App.tsx                  Entry/pause screens, pointer-lock feedback, controls HUD
  styles.css               Responsive overlays and restrained screen effects
  game/
    Game.ts                Renderer, lifecycle, frame loop, scene assembly
    Environment.ts         Procedural courtyard, instanced static props, colliders
    textures.ts            Seeded procedural surfaces and signs
    collision.ts           Engine-independent static AABB collision world
    FPSController.ts       Input, yaw/pitch, inertia, gravity, jumping, sprinting
    BillboardSystem.ts     Reusable aspect-correct horizontal-facing PNG planes
    VisualEffects.ts       Fog, lighting, static shadows, sky, camera feedback
 tests/
  collision.test.ts        Ground/walls, anti-tunneling, sliding, curbs, props, ceilings
  controller.test.ts       Movement, sprint, jump, pause/reset, look, reduced motion
```

To add a character, import an image URL and call `BillboardSystem.add({ url, position: [x, groundY, z], height, name })` in `Game.ts`. `height` is the full image-plane height in meters, including original transparent padding. New solid props must register a collider as well as visible geometry.

## Validation

- `npm run build`: passes (TypeScript + Vite). Vite reports a non-blocking bundle-size advisory: the initial JavaScript bundle includes the Three.js renderer and is approximately 749 kB minified / 209 kB gzip.
- `npm test`: **16 passing tests**.
- Headless Chromium smoke check: scene/assets loaded, entry captured the pointer, WASD/Shift/Space input was sent, walked-distance HUD updated, releasing pointer lock showed Resume, and no console or page errors were captured. Screenshots were inspected. This sandbox used software rendering; it is not a representative hardware performance benchmark.

### Manual playtest checklist

1. Enter, turn fully around, and look up/down; confirm upright, clamped mouse look.
2. Walk the center path and both side roads. Try walking into facades, cars, fences, trees, and the utility cabin.
3. Walk onto curbs, jump from ground and sidewalks, and land on/next to props.
4. Compare walking and sprinting; verify restrained bob, FOV, and landing dip.
5. Approach each cutout from different sides and view it from above/below; it stays upright and unstretched.
6. Press Esc, resume, switch tabs while moving, and confirm no stuck movement.
7. Enable OS/browser reduced motion and reload; camera motion effects should be disabled.

## Deliberate limitations

- Desktop keyboard/mouse + WebGL required; no touch or gamepad controller.
- Stylized Murino-inspired courtyard, not an accurate geographic reconstruction. Closed apartment interiors, no indoor exploration.
- Simplified static AABBs, not mesh-accurate capsule physics. Swing supports, cars, and trees have intentionally approximate collisions; small decorative details do not.
- Billboard characters are non-solid, non-interactive, unanimated cutouts. They receive lighting but do not cast dynamic shadows.
- Fixed overcast conditions, static lights/props, and no audio. Streetlight lenses are emissive, not multiple expensive shadowed point lights. Puddles have no real-time reflections.
- Performance depends on browser/GPU; no hardware benchmark or full cross-browser matrix has been run. A slow/background frame is clamped to avoid large physics jumps.
- No persistence: reloading resets the walk.
