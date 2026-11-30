import * as THREE from 'three';

/**
 * Shared, cached materials. Neon materials are unlit, not tone-mapped and pushed
 * above 1.0 so the bloom pass (threshold 1) picks them up and nothing else glows.
 */
const cache = new Map<string, THREE.Material>();

function cached<T extends THREE.Material>(key: string, make: () => T): T {
  let m = cache.get(key) as T | undefined;
  if (!m) {
    m = make();
    cache.set(key, m);
  }
  return m;
}

export const neon = (color: string, intensity = 2.4, opacity = 1) =>
  cached(`neon:${color}:${intensity}:${opacity}`, () => {
    const m = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      toneMapped: false,
      transparent: opacity < 1,
      opacity,
      depthWrite: opacity >= 1,
    });
    return m;
  });

/** Additive holographic material for projections / energy fields. */
export const holo = (color: string, opacity = 0.35, intensity = 1.6) =>
  cached(`holo:${color}:${opacity}:${intensity}`, () =>
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    }),
  );

export const holoWire = (color: string, opacity = 0.6, intensity = 1.8) =>
  cached(`holowire:${color}:${opacity}:${intensity}`, () =>
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      wireframe: true,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );

export const glass = (tint: string) =>
  cached(`glass:${tint}`, () =>
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(tint).lerp(new THREE.Color('#9fdcff'), 0.5),
      transparent: true,
      opacity: 0.13,
      roughness: 0.05,
      metalness: 0.6,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );

export const surface = (key: string, color: string, roughness = 0.6, metalness = 0.4, emissive?: string, emissiveIntensity = 0.25) =>
  cached(`surf:${key}:${color}:${emissive ?? ''}`, () =>
    new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      ...(emissive ? { emissive: new THREE.Color(emissive), emissiveIntensity } : {}),
    }),
  );

// Common palette
export const M = {
  floor: () => surface('floor', '#0c1220', 0.35, 0.6),
  floorTile: (tint: string) => surface('floortile', new THREE.Color('#0d1424').lerp(new THREE.Color(tint), 0.06).getStyle(), 0.3, 0.7),
  wall: () => surface('wall', '#141d30', 0.55, 0.55),
  wallInner: (tint: string) => surface('wallinner', new THREE.Color('#121a2c').lerp(new THREE.Color(tint), 0.1).getStyle(), 0.6, 0.4),
  trim: () => surface('trim', '#2a3550', 0.35, 0.8),
  dark: () => surface('dark', '#0a0f1a', 0.5, 0.6),
  metal: () => surface('metal', '#3b4760', 0.3, 0.9),
  desk: () => surface('desk', '#1c2640', 0.35, 0.7),
  deskTop: () => surface('desktop', '#e6eefc', 0.25, 0.2),
  chair: () => surface('chair', '#232c44', 0.6, 0.3),
  screenOff: () => surface('screenoff', '#05080f', 0.2, 0.5),
  plant: () => surface('plant', '#1fa860', 0.8, 0.0, '#0b4d2a', 0.4),
  base: () => surface('base', '#070b14', 0.7, 0.5),
};
