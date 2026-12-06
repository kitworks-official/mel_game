import type { BoxSpec } from '../district/StaticBatch';

export const BUS_BODY = { halfWidth: 1.325, halfLength: 4.3, roof: 3.14 } as const;
export const SIDE_WINDOW_EDGES = [-4.10, -3.3, -2.05, -0.75, 0.60, 1.95, 3.20, 4.10] as const;

/** Local-space visual shell only. Physics dimensions, driver target and camera are unchanged. */
export function createBusModel(): BoxSpec[] {
  const parts: BoxSpec[] = [];
  const box = (name: string, x: number, y: number, z: number, w: number, h: number, d: number, material: string) => parts.push({ name, x, y, z, w, h, d, material });
  box('floor', 0, 0.65, 0, 2.30, 0.22, 8.5, 'floor');
  box('roof', 0, 3.04, 0, 2.65, 0.20, 8.6, 'paint');
  for (const side of [-1, 1]) {
    // The waist starts above the tires; the skirt stops on both sides of each wheel opening.
    box('side waist', side * 1.265, 1.25, 0, 0.12, 0.40, 8.6, 'paint');
    for (const [a, b] of [[-4.3, -3.28], [-2.12, 2.07], [3.23, 4.3]]) {
      box('skirt between wheel arches', side * 1.265, 0.83, (a + b) / 2, 0.12, 0.44, b - a, 'paint');
      box('lower green stripe', side * 1.309, 0.92, (a + b) / 2, 0.025, 0.14, b - a, 'band');
    }
    box('window sill', side * 1.265, 1.49, 0, 0.12, 0.12, 8.6, 'band');
    box('roof gutter', side * 1.265, 2.94, 0, 0.12, 0.12, 8.6, 'band');
    for (const z of [-4.2, 4.2]) box('corner pillar', side * 1.265, 2.21, z, 0.12, 1.38, 0.2, 'paint');
    for (let i = 0; i < SIDE_WINDOW_EDGES.length - 1; i++) {
      const a = SIDE_WINDOW_EDGES[i], b = SIDE_WINDOW_EDGES[i + 1], center = (a + b) / 2;
      box(`side glass ${side}/${i}`, side * 1.267, 2.21, center, 0.018, 1.28, b - a - 0.11, 'glass');
      for (const y of [1.555, 2.865]) box('side rubber seal', side * 1.28, y, center, 0.055, 0.035, b - a, 'rubber');
      box('side rubber upright', side * 1.275, 2.21, a, 0.06, 1.34, 0.115, 'rubber');
      box('side window pillar', side * 1.27, 2.21, a, 0.085, 1.38, 0.085, 'paint');
      // Small top opening light, inset and separate from the main pane.
      box('vent window divider', side * 1.285, 2.61, center, 0.035, 0.035, b - a - 0.08, 'metal');
    }
    box('last side rubber upright', side * 1.275, 2.21, 4.1, 0.06, 1.34, 0.115, 'rubber');
    box('last side pillar', side * 1.27, 2.21, 4.1, 0.085, 1.38, 0.085, 'paint');
    // Seat pairs leave a central aisle and do not intersect the driver station.
    for (const z of [-0.9, 0.55, 2, 3.4]) {
      box('passenger cushion', side * 0.82, 1.05, z, 0.75, 0.16, 0.78, 'seat');
      box('passenger back', side * 0.82, 1.48, z + 0.36, 0.75, 0.86, 0.1, 'seat');
      box('seat leg', side * 0.82, 0.83, z, 0.1, 0.34, 0.1, 'metal');
    }
    box('mirror arm', side * 1.44, 2.38, -3.82, 0.28, 0.055, 0.06, 'metal');
    box('mirror housing', side * 1.57, 2.32, -3.82, 0.12, 0.38, 0.22, 'rubber');
    box('mirror face', side * 1.57, 2.32, -3.695, 0.09, 0.31, 0.018, 'mirror');
    box('front lamp bezel', side * 0.92, 1.08, -4.292, 0.46, 0.32, 0.055, 'metal');
    box('headlight', side * 0.92, 1.08, -4.325, 0.36, 0.23, 0.025, 'headlight');
    box('rear lamp bezel', side * 1.01, 1.02, 4.292, 0.30, 0.46, 0.055, 'rubber');
    box('rear stop light', side * 1.01, 1.10, 4.328, 0.22, 0.21, 0.025, 'tail');
    box('rear indicator', side * 1.01, 0.91, 4.328, 0.22, 0.13, 0.025, 'amber');
  }
  for (const end of [-1, 1]) {
    box('end lower body', 0, 1.08, end * 4.24, 2.65, 0.86, 0.12, 'paint');
    box('end waist stripe', 0, 1.48, end * 4.265, 2.65, 0.12, 0.07, 'band');
    box('end header', 0, 2.93, end * 4.24, 2.65, 0.16, 0.12, 'band');
    box('bumper', 0, 0.59, end * 4.34, 2.65, 0.19, 0.20, 'metal');
    for (const x of [-1.24, 0, 1.24]) box('end window pillar', x, 2.21, end * 4.26, x === 0 ? 0.075 : 0.15, 1.38, 0.08, 'paint');
    for (const x of [-1.2, 0, 1.2]) box('end rubber upright', x, 2.21, end * 4.278, 0.12, 1.34, 0.04, 'rubber');
    // Two properly framed panes at BOTH ends, inset from the exterior body plane.
    for (const x of [-0.60, 0.60]) {
      box(end < 0 ? 'windshield glass' : 'rear glass', x, 2.21, end * 4.255, 1.10, 1.28, 0.018, 'glass');
      for (const y of [1.555, 2.865]) box('end rubber seal', x, y, end * 4.278, 1.18, 0.035, 0.04, 'rubber');
    }
    box('license plate mount', 0, 0.83, end * 4.307, 0.62, 0.18, 0.025, 'metal');
    box('license plate', 0, 0.83, end * 4.325, 0.52, 0.115, 0.012, 'trim');
  }
  for (let y = 1.03; y < 1.34; y += 0.065) box('rear engine grille', 0, y, 4.31, 1.24, 0.025, 0.02, 'metal');
  for (const x of [-0.55, 0.55]) box('windshield wiper', x, 1.68, -4.28, 0.68, 0.025, 0.025, 'rubber');
  for (const z of [-1.8, 1.55]) {
    box('roof vent plinth', 0, 3.17, z, 1.2, 0.08, 0.8, 'metal');
    box('roof vent cover', 0, 3.23, z, 1.1, 0.06, 0.7, 'band');
  }
  // Driver door and two folding passenger-door outlines are visual, as before.
  for (const [side, a, b] of [[-1, -3.3, -2.05], [1, -3.3, -2.05], [1, 1.95, 3.2]]) {
    for (const z of [a, (a + b) / 2, b]) box('door stile', side * 1.31, 1.73, z, 0.025, 2.16, 0.045, 'metal');
    box('door bottom border', side * 1.31, 0.68, (a + b) / 2, 0.025, 0.045, b - a, 'metal');
    box('door handle', side * 1.326, 1.32, b - 0.15, 0.025, 0.18, 0.04, 'trim');
  }
  box('driver cushion', -0.68, 1.17, -2.45, 0.75, 0.18, 0.75, 'seat');
  box('driver back', -0.68, 1.62, -2.1, 0.75, 0.85, 0.12, 'seat');
  box('dashboard', -0.55, 1.49, -3.84, 1.45, 0.25, 0.72, 'metal');
  box('instrument panel', -0.68, 1.627, -3.68, 0.58, 0.02, 0.27, 'rubber');
  for (const x of [-0.83, -0.65, -0.47]) box('instrument dial', x, 1.642, -3.68, 0.1, 0.01, 0.12, 'trim');
  for (const x of [-0.8, 0.8]) box('grab pole', x, 1.85, -1.65, 0.04, 2.1, 0.04, 'rust');
  box('grab crossbar', 0, 2.65, -1.65, 1.65, 0.04, 0.04, 'rust');
  return parts;
}
