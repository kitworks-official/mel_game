import type { BoxSpec } from './StaticBatch';

export const FLOOR_HEIGHT = 3.2;
export const FLOOR_BASE = 0.14;
export const ACCESSIBLE_FLOORS = 3;
export interface BuildingDefinition { id: string; x: number; z: number; stairX: number; height: number; variant: 'panel' | 'patched' }
export const BUILDINGS: readonly BuildingDefinition[] = [
  { id: '7А', x: -37, z: 104, stairX: -5, height: 156, variant: 'panel' },
  { id: '9Б', x: 37, z: 104, stairX: 5, height: 174, variant: 'patched' },
];
export interface DoorDefinition {
  id: string; label: string; x: number; y: number; z: number; width: number; height: number; locked?: boolean;
}
export interface BuildingLayout {
  definition: BuildingDefinition; shell: BoxSpec[]; interior: BoxSpec[]; doors: DoorDefinition[];
  labels: { x: number; y: number; z: number; text: string; sub: string }[];
}

/** Geometry and collision share this pure blueprint. Front is z=0, interior extends to z=-22.
 * Only the lower THREE floors are modeled. A solid upper volume starts above their ceiling.
 */
export function createBuildingLayout(definition: BuildingDefinition): BuildingLayout {
  const shell: BoxSpec[] = [], interior: BoxSpec[] = [], doors: DoorDefinition[] = [];
  const labels: BuildingLayout['labels'] = [];
  const { x: ox, z: oz, stairX: sx, id } = definition;
  const box = (list: BoxSpec[], x: number, y: number, z: number, w: number, h: number, d: number, material: string, name: string, solid = true) => {
    list.push({ x: ox + x, y, z: oz + z, w, h, d, material, solid, name: `${id}: ${name}` });
  };
  const door = (name: string, x: number, floor: number, z: number, width = 1.5, locked = false) => {
    doors.push({ id: `${id}-${name}-${floor}`, label: name, x: ox + x, y: FLOOR_BASE + floor * FLOOR_HEIGHT, z: oz + z, width, height: 2.5, locked });
  };
  const doorwayWall = (floor: number, z: number, left: number, right: number, opening: number, name: string) => {
    const y = FLOOR_BASE + floor * FLOOR_HEIGHT;
    const half = 0.85;
    if (opening - half > left) box(interior, (left + opening - half) / 2, y + 1.5, z, opening - half - left, 3, 0.18, 'plaster', `${name} wall`);
    if (right > opening + half) box(interior, (right + opening + half) / 2, y + 1.5, z, right - opening - half, 3, 0.18, 'plaster', `${name} wall`);
    box(interior, opening, y + 2.77, z, 1.7, 0.46, 0.18, 'plaster', 'door lintel');
  };
  // Hollow lower shell. Dirty window openings have solid narrow glass bounds for safety.
  for (let floor = 0; floor < ACCESSIBLE_FLOORS; floor++) {
    const y = FLOOR_BASE + floor * FLOOR_HEIGHT;
    for (const side of [-1, 1]) box(shell, side * 15, y + 1.6, -11, 0.35, 3.2, 22, 'exterior', 'side wall');
    for (const z of [0, -22]) {
      // Elevator landing portals share the original centered entry width on all three floors.
      const entrance = z === 0;
      if (entrance) {
        box(shell, -8, y + 1.3, z, 14, 2.6, 0.35, 'exterior', 'entrance left');
        box(shell, 8, y + 1.3, z, 14, 2.6, 0.35, 'exterior', 'entrance right');
      } else box(shell, 0, y + 0.45, z, 30, 0.9, 0.35, 'exterior', 'window sill wall');
      box(shell, 0, y + 2.9, z, 30, 0.6, 0.35, 'exterior', 'floor panel header');
      if (!entrance) {
        for (let x = -14; x <= 14; x += 4) box(shell, x, y + 1.75, z, 1.55, 1.7, 0.35, 'exterior', 'window pier');
        for (let x = -12; x <= 12; x += 4) {
          box(shell, x, y + 1.75, z, 2.45, 1.7, 0.05, 'glass', 'dirty window');
          box(shell, x, y + 1.75, z + 0.04, 0.065, 1.7, 0.06, 'trim', 'window mullion', false);
        }
      } else {
        // Windows on the entry facade are dark glazed recesses in the thick lower panel.
        for (const x of [-12, -8, -4, 4, 8, 12]) box(shell, x, y + 1.8, 0.2, 2.3, 1.4, 0.04, 'glass', 'front window', false);
      }
    }
    // Floor slabs around the open switchback stairwell; never a slab across the stairs.
    box(interior, 0, y - 0.09, -4, 30, 0.18, 8, 'floor', 'front landing floor');
    box(interior, 0, y - 0.09, -18.7, 30, 0.18, 6.6, 'floor', 'rear apartment floor');
    const left = sx - 2.7, right = sx + 2.7;
    box(interior, (-15 + left) / 2, y - 0.09, -11.7, left + 15, 0.18, 7.4, 'floor', 'left apartment floor');
    box(interior, (right + 15) / 2, y - 0.09, -11.7, 15 - right, 0.18, 7.4, 'floor', 'right apartment floor');
    if (floor === 0) box(interior, sx, y - 0.09, -11.7, 5.4, 0.18, 7.4, 'floor', 'ground stair floor');
    // Stair enclosure and apartment doors off the wide corridor.
    for (const x of [left, right]) box(interior, x, y + 1.5, -15, 0.18, 3, 14, 'plaster', 'stairwell partition');
    doorwayWall(floor, -8, -14.8, left, -11, 'left apartment');
    doorwayWall(floor, -8, right, 14.8, 11, 'right apartment');
    door(`Квартира ${floor * 2 + 1}`, -11, floor, -8);
    door(`Квартира ${floor * 2 + 2}`, 11, floor, -8);
    // Distinct second layout: an extra divided room on the broad left side.
    const roomX = sx < 0 ? 8 : -8;
    const roomLeft = sx < 0 ? right : -14.8, roomRight = sx < 0 ? 14.8 : left;
    doorwayWall(floor, definition.variant === 'panel' ? -15 : -13, roomLeft, roomRight, roomX, 'rear room');
    door('Комната', roomX, floor, definition.variant === 'panel' ? -15 : -13, 1.5);
    if (definition.variant === 'patched') box(interior, -11.8, y + 1.5, -18.5, 0.16, 3, 6.8, 'plaster', 'service alcove wall');
    // Empty furnishings are limited and deliberately outside door/stair routes.
    box(interior, sx < 0 ? 13 : -13, y + 0.37, -19.5, 1.3, 0.74, 2, 'wood', 'abandoned cabinet');
    box(interior, sx < 0 ? 4 : -4, y + 0.29, -18.7, 2, 0.58, 0.8, 'fabric', 'worn sofa');
    box(interior, -13.5, y + 0.035, -5, 1.8, 0.07, 0.5, 'debris', 'fallen plaster', false);
    // Dark lower paint band and occasional surface patches, not collision clutter.
    for (const x of [-7, 7]) box(interior, x, y + 0.6, -0.2, 10, 1.2, 0.04, 'band', 'lobby paint', false);
    labels.push({ x: ox + sx, y: y + 2.1, z: oz - 7.85, text: `ЭТАЖ ${floor + 1}`, sub: `${id} / 3 ЭТАЖА` });
    if (floor < 2) {
      for (let i = 0; i < 10; i++) {
        const rise = (i + 1) * 0.16;
        box(interior, sx - 1.25, y + rise - 0.08, -8 - (i + 0.5) * 0.52, 2.15, 0.16, 0.52, 'stairs', 'ascending stair');
        box(interior, sx + 1.25, y + 1.6 + rise - 0.08, -13.2 + (i + 0.5) * 0.52, 2.15, 0.16, 0.52, 'stairs', 'return stair');
      }
      box(interior, sx, y + 1.51, -14.3, 5.4, 0.18, 2.2, 'stairs', 'half landing');
    } else {
      // A short final flight ends at a physically locked upper-access door, not a fourth floor.
      for (let i = 0; i < 5; i++) box(interior, sx - 1.25, y + (i + 1) * 0.16 - 0.08, -8 - (i + 0.5) * 0.52, 2.15, 0.16, 0.52, 'stairs', 'blocked upper stair');
      doors.push({ id: `${id}-upper`, label: 'Этажи 4+ — закрыто', x: ox + sx - 1.25, y: y + 0.8, z: oz - 10.6, width: 2.15, height: 2.25, locked: true });
      box(interior, sx - 1.25, y + 1.15, -11, 2.35, 2.3, 0.35, 'debris', 'upper passage barricade');
    }
  }
  // Central solid stringer separates the flights and prevents shortcut falls.
  box(interior, sx, 4.8, -10.6, 0.18, 9.6, 5.2, 'band', 'stair spine');
  box(interior, 0, 9.83, -11, 30, 0.18, 22, 'plaster', 'third floor ceiling');
  door('Подъезд', 0, 0, 0, 1.8);
  for (const x of [-1.2, 1.2]) box(shell, x, 1.45, 0.12, 0.28, 2.9, 0.6, 'band', 'entry frame');
  box(shell, 0, 2.95, 1, 4.2, 0.22, 2.8, 'band', 'entry canopy');
  labels.push({ x: ox + 2.7, y: 2.2, z: oz + 0.25, text: id, sub: 'ПОДЪЕЗД / E' });
  return { definition, shell, interior, doors, labels };
}

export const DISTRICT_BOUNDS = { minX: -151, maxX: 151, minZ: -105, maxZ: 201 };
export function isDistrictRoad(x: number, z: number) {
  return (Math.abs(x) < 7 && z > 24 && z < 190)
    || (Math.abs(Math.abs(x) - 72) < 7 && z > -87 && z < 183)
    || ([64, 114, 158, -68].some(roadZ => Math.abs(z - roadZ) < 7) && Math.abs(x) < 140)
    || (Math.abs(z - 29) < 6 && Math.abs(x) < 34)
    || (Math.abs(Math.abs(x) - 29) < 5 && Math.abs(z) < 29);
}
