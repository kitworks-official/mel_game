import * as THREE from 'three';
import { groundTexture, type GroundKind } from './textures';

/** Constant meter-scale box projection, including instanced boxes. No per-mesh UV stretching.
 * One repeating sample + broad world-space wear; normal-directed projection also covers curbs.
 * Composes with the existing radial fog hook; standard lighting/flashlight/shadows stay intact.
 */
export function configureWorldSurface(material: THREE.MeshStandardMaterial, metersPerTile: number) {
  if (!Number.isFinite(metersPerTile) || metersPerTile <= 0) throw new Error('Surface tile size must be positive');
  material.userData.surfaceTileMeters = metersPerTile;
  const previous = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    shader.uniforms.surfaceTileMeters = { value: metersPerTile };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSurfaceWorld;');
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 surfacePosition = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        surfacePosition = instanceMatrix * surfacePosition;
      #endif
      vSurfaceWorld = (modelMatrix * surfacePosition).xyz;
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSurfaceWorld;\nuniform float surfaceTileMeters;');
    // All relief/roughness samples use the same meter-scale coordinates as albedo.
    shader.fragmentShader = shader.fragmentShader.replace('uniform float surfaceTileMeters;', `uniform float surfaceTileMeters;
      vec2 murinoSurfaceUV(){ vec3 n=abs(normalize(cross(dFdx(vSurfaceWorld),dFdy(vSurfaceWorld))));
      return (n.y>=max(n.x,n.z)?vSurfaceWorld.xz:n.x>n.z?vSurfaceWorld.zy:vSurfaceWorld.xy)/surfaceTileMeters; }
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', THREE.ShaderChunk.roughnessmap_fragment.replaceAll('vRoughnessMapUv','murinoSurfaceUV()'));
    shader.fragmentShader = shader.fragmentShader.replace('#include <bumpmap_pars_fragment>', THREE.ShaderChunk.bumpmap_pars_fragment.replaceAll('vBumpMapUv','murinoSurfaceUV()'));
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      #ifdef USE_MAP
        vec3 surfaceNormal = abs(normalize(cross(dFdx(vSurfaceWorld), dFdy(vSurfaceWorld))));
        vec2 surfaceUV = surfaceNormal.y >= max(surfaceNormal.x, surfaceNormal.z) ? vSurfaceWorld.xz
          : surfaceNormal.x > surfaceNormal.z ? vSurfaceWorld.zy : vSurfaceWorld.xy;
        vec4 surfaceTexel = texture2D(map, surfaceUV / surfaceTileMeters);
        float surfaceWear = 0.94 + 0.045 * sin(vSurfaceWorld.x * 0.19 + sin(vSurfaceWorld.z * 0.13))
          + 0.035 * sin(vSurfaceWorld.z * 0.43 + vSurfaceWorld.x * 0.31);
        diffuseColor *= vec4(surfaceTexel.rgb * surfaceWear, surfaceTexel.a);
      #endif
    `);
  };
  material.customProgramCacheKey = () => `${key}/murino-world-surface-v1/${metersPerTile}`;
  material.needsUpdate = true;
  return material;
}

/** A per-environment palette shares only four small procedural maps across all surface variants. */
export class SurfacePalette {
  private maps = new Map<GroundKind, THREE.CanvasTexture>();
  material(kind: GroundKind, color: string, metersPerTile = kind === 'concrete' ? 3 : 4, roughness = 0.97) {
    let map = this.maps.get(kind);
    if (!map) { map = groundTexture(kind); this.maps.set(kind, map); }
    const material = new THREE.MeshStandardMaterial({ color, map, roughness });
    material.name = `world-${kind}-${color}`;
    return configureWorldSurface(material, metersPerTile);
  }
}
