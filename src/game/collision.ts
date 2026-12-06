export interface Vec3 { x: number; y: number; z: number }
export interface Collider { min: Vec3; max: Vec3; name?: string; enabled?: boolean; owner?: string }
export interface Body { position: Vec3; radius: number; height: number; grounded: boolean }
export interface MoveResult { hitX: boolean; hitZ: boolean; hitCeiling: boolean; grounded: boolean }

/** Static AABBs, a box-shaped player, and a solid y=0 ground plane.
 * Motion is subdivided so even a long displacement cannot tunnel through a fence.
 */
export class CollisionWorld {
  readonly colliders: Collider[] = [];
  /** Optional local holes; other scenes retain their original solid ground. */
  readonly groundVoids:{minX:number;maxX:number;minZ:number;maxZ:number}[]=[];
  groundHeight(x:number,z:number){return this.groundVoids.some(r=>x>r.minX&&x<r.maxX&&z>r.minZ&&z<r.maxZ)?-Infinity:0;}
  canStand(p:Vec3,radius=.32,height=1.78){
    if(!this.canOccupy(p,radius,height))return false;
    return [[0,0],[-radius,-radius],[radius,-radius],[-radius,radius],[radius,radius]].every(([x,z])=>{const floor=this.surfaceHeight(p.x+x,p.z+z,p.y+.19);return Number.isFinite(floor)&&p.y-floor>=-.19&&p.y-floor<.3;});
  }

  addBox(x: number, y: number, z: number, w: number, h: number, d: number, name?: string) {
    const collider: Collider = {
      min: { x: x - w / 2, y: y - h / 2, z: z - d / 2 },
      max: { x: x + w / 2, y: y + h / 2, z: z + d / 2 }, name,
    };
    this.colliders.push(collider);
    return collider;
  }

  /** Segment/AABB slab test for interaction occlusion. Endpoints are excluded. */
  hasLineOfSight(from: Vec3, to: Vec3, ignore?: Collider): boolean {
    for (const collider of this.colliders) {
      if (collider.enabled === false || collider === ignore) continue;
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

  /** First static surface on a segment. Optional padding sweeps a medium projectile volume against cover. */
  segmentHit(from:Vec3,to:Vec3,padding=0):Vec3|null {
    let first=Infinity;
    for(const c of this.colliders){if(c.enabled===false)continue;let near=0,far=1;
      for(const axis of ['x','y','z'] as const){const d=to[axis]-from[axis];if(Math.abs(d)<1e-9){if(from[axis]<(c.min[axis]-padding)||from[axis]>(c.max[axis]+padding)){near=2;break;}}
        else {const a=((c.min[axis]-padding)-from[axis])/d,b=((c.max[axis]+padding)-from[axis])/d;near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b));}}
      if(near<=far&&far>0&&near<first&&near>=0&&near<=1)first=near;
    }
    return Number.isFinite(first)?{x:from.x+(to.x-from.x)*first,y:from.y+(to.y-from.y)*first,z:from.z+(to.z-from.z)*first}:null;
  }

  canOccupy(position: Vec3, radius = 0.32, height = 1.78): boolean {
    return !this.colliders.some(c => c.enabled !== false && position.y + height > c.min.y + 0.001
      && position.y < c.max.y - 0.001 && this.overlapsXZ({ position, radius, height, grounded: false }, c));
  }

  surfaceHeight(x: number, z: number, maximum = 0.2) {
    let height = this.groundHeight(x,z);
    for (const c of this.colliders) if (c.enabled !== false && c.max.y <= maximum
      && x >= c.min.x && x <= c.max.x && z >= c.min.z && z <= c.max.z) height = Math.max(height, c.max.y);
    return height;
  }

  private overlapsXZ(body: Body, c: Collider) {
    const p = body.position, r = body.radius;
    return c.enabled !== false && p.x + r > c.min.x && p.x - r < c.max.x && p.z + r > c.min.z && p.z - r < c.max.z;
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
            const blockedAbove = this.colliders.some(other => other.enabled !== false && other !== c && this.overlapsXZ(body, other)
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
        let floor = this.groundHeight(body.position.x,body.position.z);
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
