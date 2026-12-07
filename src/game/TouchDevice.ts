/** Primary coarse pointer + touch capability: do not show a phone overlay for a desktop mouse. */
export function isTouchDevice() {
  return navigator.maxTouchPoints > 0 && window.matchMedia('(pointer: coarse)').matches;
}
