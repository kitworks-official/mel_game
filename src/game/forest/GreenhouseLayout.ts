/** Integer-indexed planting slots: the old floating-point z loop emitted an eleventh row. */
export const GREENHOUSE_BAYS = [-92, -83, -74] as const;
export const GREENHOUSE_SLOTS = GREENHOUSE_BAYS.flatMap(bay => [-1, 1].flatMap(side =>
  Array.from({length: 10}, (_, row) => ({x: bay + side * 2.1, z: -25 + row * 1.4, row, bay, side})),
));
// This existing quest pickup occupies a planting slot, not an extra plant in the aisle.
export const SWEET_ROOT_SLOT = GREENHOUSE_SLOTS[1];
export const DECORATIVE_SPROUTS = GREENHOUSE_SLOTS.filter(slot => slot !== SWEET_ROOT_SLOT);
