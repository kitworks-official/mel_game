import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { configureRadialFog } from '../src/game/VisualEffects';

test('radial fog uses real view distance, composes existing hooks, and is configured only once', () => {
  const material = new THREE.MeshStandardMaterial(); let calls = 0;
  material.onBeforeCompile = () => { calls++; };
  configureRadialFog(material);
  const version = material.version;
  configureRadialFog(material); assert.equal(material.version, version);
  const shader = { vertexShader: '#include <fog_pars_vertex>\n#include <fog_vertex>', fragmentShader: '#include <fog_pars_fragment>\n#include <fog_fragment>' } as THREE.WebGLProgramParametersWithUniforms;
  material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  assert.equal(calls, 1); assert.match(shader.vertexShader, /vMurinoFogPosition = mvPosition.xyz/);
  assert.match(shader.fragmentShader, /length\(vMurinoFogPosition\)/);
  assert.doesNotMatch(shader.vertexShader, /length\(/);
  assert.match(material.customProgramCacheKey(), /murino-radial-fog/);
});

test('unfogged sky is left untouched so its output color can exactly match distant fog', () => {
  const sky = new THREE.MeshBasicMaterial({ fog: false, toneMapped: false });
  const before = sky.onBeforeCompile;
  configureRadialFog(sky); assert.equal(sky.onBeforeCompile, before);
});
