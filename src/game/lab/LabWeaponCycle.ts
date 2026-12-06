import { hasLab, type LabSave } from "./LabState";
export function cycleAvailableTool<T extends string>(
  available: readonly T[],
  current: T,
  delta: number,
): T {
  if (available.length < 2 || !Number.isFinite(delta) || delta === 0)
    return current;
  const index = Math.max(0, available.indexOf(current));
  // DOM wheel up has negative deltaY: up advances, down reverses.
  return available[
    (index + (delta < 0 ? 1 : -1) + available.length) % available.length
  ];
}
export function availableLabTools(s: LabSave): LabSave["tool"][] {
  return hasLab(s, "plasma")
    ? ["crowbar", "saw", "plasma"]
    : ["crowbar", "saw"];
}
