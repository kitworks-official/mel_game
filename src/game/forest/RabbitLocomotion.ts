/** Shared presentation of the original cache-guide hop. No movement, AI, saves or audio. */
export class RabbitLocomotion {
  phase = 0;
  lift = 0;
  update(distance: number, dt: number) {
    if (dt <= 0) return this.lift;
    // At the guide's 2.2 m/s this is the original clock * 7 cadence.
    if (distance > 0.00001) this.phase += distance * 7 / 2.2;
    const target = distance > 0.00001 ? Math.abs(Math.sin(this.phase)) * .1 : 0;
    this.lift += (target - this.lift) * (1 - Math.exp(-24 * dt));
    if (this.lift < .0001) this.lift = 0;
    return this.lift;
  }
}
