import type { BoxSpec } from '../district/StaticBatch';

export const APARTMENT_SPAWN = { x: -4.5, y: 0, z: 0.2 };
export const STARTER_POSITIONS = {
  flashlight: { x: -5.4, y: 1.03, z: 1.35 }, battery: { x: 6.9, y: 1.02, z: 0.2 },
  meat: { x: 6.85, y: 0.97, z: -3.35 }, vkusnost: { x: -3.25, y: 0.60, z: -1.9 },
};
/** Shared physical/render layout: a living room, kitchen, hall and blocked-stair lift landing. */
export function createApartmentLayout() {
  const boxes: BoxSpec[] = [];
  const box = (name: string, x: number, y: number, z: number, w: number, h: number, d: number, material: string, solid = true, yaw = 0) => boxes.push({ name, x, y, z, w, h, d, material, solid, yaw });
  box('parquet floor', 0, -0.09, 0, 16, 0.18, 12, 'floor'); box('ceiling', 0, 3.18, 0, 16, 0.16, 12, 'ceiling');
  for (const x of [-8, 8]) box('apartment exterior wall', x, 1.55, 0, 0.18, 3.1, 12, 'wall');
  // Front wall: crash breach on the left, intact kitchen window on the right.
  for (const [a, b] of [[-8, -5.5], [-1, 2.5], [6.3, 8]]) box('outer wall beside opening', (a + b) / 2, 1.55, -6, b - a, 3.1, 0.22, 'wall');
  box('window sill', 4.4, 0.43, -6, 3.8, 0.86, 0.22, 'wall'); box('window lintel', 4.4, 2.85, -6, 3.8, 0.5, 0.22, 'wall');
  box('dirty kitchen glazing', 4.4, 1.73, -6, 3.8, 1.72, 0.04, 'glass');
  for (const x of [2.5, 4.4, 6.3]) box('kitchen window frame', x, 1.75, -5.96, 0.06, 1.76, 0.09, 'wood', false);
  box('kitchen window sill', 4.4, 0.9, -5.82, 4, 0.08, 0.4, 'wood', false);
  // Real openings between rooms; circulation stays out of furniture footprints.
  const doorway = (name: string, z: number, a: number, b: number, opening: number, width = 1.7) => {
    for (const [left, right] of [[a, opening - width / 2], [opening + width / 2, b]]) if (right > left) box(name, (left + right) / 2, 1.55, z, right - left, 3.1, 0.16, 'wall');
    box(`${name} lintel`, opening, 2.83, z, width, 0.55, 0.16, 'wall');
  };
  box('living kitchen partition', 1, 1.55, -2, 0.16, 3.1, 8, 'wall');
  doorway('living hall partition', 2, -8, 1, -3); doorway('kitchen hall partition', 2, 1, 8, 4.2);
  doorway('apartment entrance', 6, -8, 8, 0, 1.8);
  for (const z of [2.0, 5.9]) for (const x of [-6.8, 6.8]) box('skirting', x, 0.08, z, 2.1, 0.12, 0.06, 'wood', false);
  // Living room: sofa, arms, cushions, coffee table, cabinet, wardrobe, shelf and fallen chair.
  box('sofa base', -6.1, 0.33, -3.2, 2.7, 0.54, 1.05, 'wood');
  box('sofa back', -6.1, 0.88, -3.67, 2.7, 0.95, 0.19, 'cloth');
  for (const x of [-7.35, -4.85]) box('sofa arm', x, 0.68, -3.2, 0.22, 0.64, 1, 'wood');
  for (const x of [-6.9, -6.1, -5.3]) box('sofa cushion', x, 0.65, -3.15, 0.74, 0.18, 0.8, 'cloth', false);
  box('coffee table', -3.25, 0.53, -1.9, 1.45, 0.1, 0.85, 'wood');
  for (const dx of [-0.58, 0.58]) for (const dz of [-0.3, 0.3]) box('table leg', -3.25 + dx, 0.26, -1.9 + dz, 0.065, 0.52, 0.065, 'wood');
  box('wardrobe', -7.1, 1.18, 0.1, 1.45, 2.36, 0.68, 'wood');
  for (const x of [-7.45, -6.75]) { box('wardrobe inset door', x, 1.2, 0.455, 0.64, 2.16, 0.03, 'floor', false); box('wardrobe handle', x + 0.18, 1.15, 0.49, 0.025, 0.18, 0.04, 'metal', false); }
  box('low hall cabinet', -5.4, 0.46, 1.35, 1.9, 0.92, 0.65, 'wood');
  for (const x of [-5.85, -4.95]) box('cabinet handle', x, 0.68, 1.0, 0.25, 0.025, 0.045, 'metal', false);
  for (const y of [0.2, 1.25, 2.25]) box('bookcase shelf', 0.55, y, -3.8, 0.7, 0.06, 2, 'wood', false);
  box('bookcase side', 0.55, 1.2, -4.8, 0.7, 2.4, 0.07, 'wood');
  for (let i = 0; i < 7; i++) box('old book', 0.55, 1.43, -4.6 + i * 0.2, 0.37, 0.3 + i % 2 * 0.05, 0.12, i % 2 ? 'paper' : 'red', false);
  box('displaced chair seat', -1.2, 0.38, -0.4, 0.52, 0.09, 0.52, 'wood', false, 0.38);
  box('displaced chair back', -1.2, 0.7, -0.65, 0.52, 0.64, 0.07, 'wood', false, 0.38);
  // Kitchen cupboards and countertops, sink, stove and recognizable domestic details.
  for (const z of [-4.5, -3.3, -2.1, -0.9, 0.3]) {
    box('kitchen base cabinet', 7.2, 0.44, z, 1.25, 0.88, 1.16, 'wood');
    box('countertop', 7.15, 0.93, z, 1.35, 0.1, 1.2, 'tile');
    box('cabinet handle', 6.54, 0.73, z, 0.035, 0.03, 0.31, 'metal', false);
    box('upper cupboard', 7.52, 2.14, z, 0.52, 0.9, 1.12, 'wood');
    box('upper cupboard handle', 7.23, 2.08, z + 0.25, 0.04, 0.14, 0.025, 'metal', false);
  }
  box('stove top', 7.14, 0.99, -4.5, 1.1, 0.035, 1, 'metal', false);
  for (const dx of [-0.24, 0.24]) for (const dz of [-0.25, 0.25]) box('stove burner', 7.14 + dx, 1.015, -4.5 + dz, 0.22, 0.02, 0.22, 'dark', false);
  box('sink rim', 7.15, 0.99, -2.1, 0.85, 0.035, 0.75, 'metal', false); box('sink basin', 7.15, 1.014, -2.1, 0.64, 0.02, 0.55, 'dark', false);
  box('tap stem', 7.56, 1.16, -2.1, 0.045, 0.3, 0.045, 'metal', false); box('tap spout', 7.44, 1.29, -2.1, 0.28, 0.04, 0.045, 'metal', false);
  box('refrigerator', 1.8, 0.95, -4.9, 1.2, 1.9, 1.15, 'tile'); box('fridge handle', 1.36, 1.2, -4.28, 0.055, 0.38, 0.05, 'metal', false);
  box('dining table top', 4.3, 0.76, -2, 1.45, 0.1, 1.6, 'wood');
  for (const dx of [-0.55, 0.55]) for (const dz of [-0.6, 0.6]) box('dining table leg', 4.3 + dx, 0.36, -2 + dz, 0.08, 0.72, 0.08, 'wood');
  for (const z of [-3.15, -0.85]) {
    box('kitchen chair seat', 4.3, 0.44, z, 0.52, 0.09, 0.5, 'wood');
    box('kitchen chair back', 4.3, 0.85, z + (z < -2 ? -0.2 : 0.2), 0.52, 0.8, 0.07, 'wood');
    for (const dx of [-0.2, 0.2]) for (const dz of [-0.18, 0.18]) box('chair leg', 4.3 + dx, 0.22, z + dz, 0.045, 0.44, 0.045, 'wood');
  }
  box('table plate', 4.3, 0.825, -2, 0.43, 0.02, 0.43, 'tile', false); box('folded cloth', 4.65, 0.83, -1.7, 0.28, 0.025, 0.35, 'cloth', false);
  // Embedded carriage wreck fills the breach; remaining rooms are intact and explorable.
  box('wreck lower body', -3.25, 0.53, -5.85, 4.4, 1.06, 1.1, 'metal');
  box('wreck roof panel', -3.25, 2.6, -5.72, 4.4, 0.2, 1.05, 'ceiling', true, -0.06);
  for (const x of [-5.35, -3.25, -1.15]) box('wreck window pillar', x, 1.8, -5.7, 0.12, 1.65, 0.16, 'metal');
  box('wreck remaining window rail', -3.25, 1.03, -5.6, 4.4, 0.12, 0.14, 'wood');
  box('wreck closed safety bulkhead', -3.25, 1.7, -6.15, 4.4, 1.3, 0.15, 'dark');
  box('wreck berth frame', -3.3, 0.42, -4.85, 2.1, 0.12, 0.7, 'wood', true, 0.12);
  box('wreck torn berth mattress', -3.3, 0.54, -4.85, 2.05, 0.13, 0.66, 'cloth', false, 0.12);
  for (let i = 0; i < 14; i++) {
    const x = -5.6 + i % 7 * 0.7, z = -5.0 + Math.floor(i / 7) * 0.45;
    box('crash plaster rubble', x, 0.1 + i % 3 * 0.025, z, 0.33 + i % 2 * 0.12, 0.2, 0.22, 'concrete', false, i * 0.4);
  }
  box('dislodged wall panel', -1.45, 0.12, -3.8, 1.1, 0.22, 0.6, 'wall', true, -0.24);
  // Landing with an actual lift and visible stairs on BOTH sides, each blocked physically.
  box('landing floor', 0, -0.09, 11.7, 16, 0.18, 11.4, 'concrete'); box('landing ceiling', 0, 3.18, 11.7, 16, 0.16, 11.4, 'ceiling');
  for (const x of [-8, 8]) box('landing outside wall', x, 1.55, 11.7, 0.2, 3.1, 11.4, 'concrete');
  box('landing back wall', 0, 1.55, 17.4, 16, 3.1, 0.2, 'concrete');
  for (const x of [-5, 5]) {
    for (let i = 0; i < 6; i++) box('blocked stair tread', x, (i + 1) * 0.16 - 0.08, 10.3 + i * 0.48, 2.6, 0.16, 0.48, 'concrete');
    box('stair debris wardrobe', x, 1.45, 11.7, 2.75, 2.9, 0.9, 'wood', true, 0.07);
    box('stair garbage', x - 0.7, 0.6, 10.9, 1.2, 1.2, 0.8, 'dark');
    box('stair rubble', x + 0.65, 0.45, 10.7, 1.2, 0.9, 0.95, 'concrete');
    box('blocked stair rail', x + 1.4, 1.3, 11.4, 0.07, 1.3, 2.5, 'metal');
  }
  for (const [x, z] of [[-4, -2], [4.4, -1.8], [0, 4.0], [0, 10]]) {
    box('ceiling fixture mount', x, 3.04, z, 0.46, 0.12, 0.46, 'metal', false);
    box('ceiling fixture glass', x, 2.96, z, 0.36, 0.06, 0.36, 'lamp', false);
  }
  return boxes;
}
