import * as THREE from "three";
import type { LabSave } from "./LabState";
export const TURRET = {
  yaw: (70 * Math.PI) / 180,
  pitch: (40 * Math.PI) / 180,
  overheat: 3,
  lock: 1.5,
  laserWarning: 1,
  laserDamage: 10,
};
export function clampTurret(yaw: number, pitch: number) {
  return {
    yaw: THREE.MathUtils.clamp(yaw, -TURRET.yaw, TURRET.yaw),
    pitch: THREE.MathUtils.clamp(pitch, -TURRET.pitch, TURRET.pitch),
  };
}
export function beginFlightWave(s: LabSave, wave: number) {
  s.flightWave = wave;
  s.flightTime = 0;
  s.hull = 100;
  s.flightHP = Array(wave + 2).fill(40);
  s.flightTimers = Array.from({ length: wave + 2 }, (_, i) => 2 + i * 1.3);
  s.turretHeat = 0;
  s.turretLock = 0;
}

/** Third wave: individual three-second slots, then a shared final five seconds.
 * Derived from the saved clock so reloading cannot duplicate a laser strike. */
export function finalWaveLaser(index: number, previous: number, time: number) {
  const strikes = [2, 5, 8, 11, 14, 17]
    .filter((_, slot) => slot % 4 === index)
    .concat([20, 21.6, 23.2]);
  return {
    warning: strikes.some((at) => time >= at - 1 && time < at),
    hit: strikes.some((at) => previous < at && time >= at),
  };
}
