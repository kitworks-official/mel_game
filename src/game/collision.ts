export interface Vec3 { x: number; y: number; z: number }
export interface Collider { min: Vec3; max: Vec3; name?: string }
export interface Body { position: Vec3; radius: number; height: number; grounded: boolean }
export interface MoveResult { hitX: boolean; hitZ: boolean; hitCeiling: boolean; grounded: boolean }

/** Static AABBs, a box-shaped player, and a solid y=0 ground plane.
 * Motion is subdivided so even a long displacement cannot tunnel through a fence.
 */
export class CollisionWorld {
  readonly colliders: Collider[] = [];

  addBox(x: number, y: number, z: number, w: number, h: number, d: number, name?: string) {
    this.colliders.push({
      min: { x: x - w / 2, y: y - h / 2, z: z - d / 2 },
      max: { x: x + w / 2, y: y + h / 2, z: z + d / 2 }, name,
    });
  }

  /** Segment/AABB slab test for interaction occlusion. Endpoints are excluded. */
  hasLineOfSight(from: Vec3, to: Vec3): boolean {
    for (const collider of this.colliders) {
      let near = 0, far = 1;
      for (const axis of ['x', 'y', 'z'] as const) {
        const delta = to[axis] - from[axis];
        if (Math.abs(delta) < 1e-9) {
          if (from[axis] < collider.min[axis] || from[axis] > collider.max[axis]) { near = 2; break; }
        } else {
          const a = (collider.min[axis] - from[axis]) / delta;
          const b = (collider.max[axis] - from[axis]) / delta;
          near = Math.max(near, Math.min(a, b));
          far = Math.min(far, Math.max(a, b));
        }
      }
      if (near <= far && far > 0.001 && near < 0.999) return false;
    }
    return true;
  }

  private overlapsXZ(body: Body, c: Collider) {
    const p = body.position, r = body.radius;
    return p.x + r > c.min.x && p.x - r < c.max.x && p.z + r > c.min.z && p.z - r < c.max.z;
  }

  move(body: Body, dx: number, dy: number, dz: number): MoveResult {
    const result: MoveResult = { hitX: false, hitZ: false, hitCeiling: false, grounded: false };
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) / 0.12));
    let stepAllowed = body.grounded;
    for (let i = 0; i < steps; i++) {
      result.grounded = false;
      for (const axis of ['x', 'z'] as const) {
        const delta = (axis === 'x' ? dx : dz) / steps;
        if (delta === 0) continue;
        body.position[axis] += delta;
        for (const c of this.colliders) {
          const p = body.position;
          if (!this.overlapsXZ(body, c) || p.y >= c.max.y - 0.0001 || p.y + body.height <= c.min.y) continue;
          // Low curbs are automatically stepped over; benches and fences are not.
          if (stepAllowed && c.max.y - p.y <= 0.19) {
            const top = c.max.y;
            const blockedAbove = this.colliders.some(other => other !== c && this.overlapsXZ(body, other)
              && other.min.y < top + body.height && other.max.y > top + 0.001);
            if (!blockedAbove) { p.y = top; continue; }
          }
          p[axis] = delta > 0 ? c.min[axis] - body.radius : c.max[axis] + body.radius;
          if (axis === 'x') result.hitX = true;
          else result.hitZ = true;
        }
      }
      const oldY = body.position.y;
      body.position.y += dy / steps;
      if (dy <= 0) {
        let floor = 0;
        for (const c of this.colliders) {
          if (this.overlapsXZ(body, c) && oldY >= c.max.y - 0.001 && body.position.y <= c.max.y) floor = Math.max(floor, c.max.y);
        }
        if (body.position.y <= floor) {
          body.position.y = floor;
          result.grounded = true;
          stepAllowed = true;
        }
      } else {
        for (const c of this.colliders) {
          if (this.overlapsXZ(body, c) && oldY + body.height <= c.min.y + 0.001 && body.position.y + body.height >= c.min.y) {
            body.position.y = c.min.y - body.height;
            result.hitCeiling = true;
          }
        }
      }
    }
    body.grounded = result.grounded;
    return result;
  }
}
