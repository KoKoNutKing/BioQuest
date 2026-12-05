import { writeFile } from 'node:fs/promises';
import {
  CylinderGeometry, Group, Mesh, MeshStandardMaterial, Scene, SphereGeometry, Vector3,
} from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

// GLTFExporter uses FileReader to assemble its final binary blob.
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};

const sphere = new SphereGeometry(1, 12, 8);
const materials = new Map();
const up = new Vector3(0, 1, 0);

function addMesh(parent, geometry, color) {
  if (!materials.has(color)) materials.set(color, new MeshStandardMaterial({ color, roughness: 0.72 }));
  const mesh = new Mesh(geometry, materials.get(color));
  parent.add(mesh);
  return mesh;
}

function oval(parent, color, position, scale, yaw = 0) {
  const mesh = addMesh(parent, sphere, color);
  mesh.position.set(...position);
  mesh.scale.set(...scale);
  mesh.rotation.y = yaw;
  return mesh;
}

function rod(parent, color, a, b, start, end) {
  const tip = new Vector3(...b);
  const base = new Vector3(...a);
  const direction = tip.clone().sub(base);
  const mesh = addMesh(parent, new CylinderGeometry(end, start, direction.length(), 6), color);
  mesh.position.copy(base).lerp(tip, 0.5);
  mesh.quaternion.setFromUnitVectors(up, direction.normalize());
}

function part(parent, name, position = [0, 0, 0]) {
  const group = new Group();
  group.name = name;
  group.position.set(...position);
  parent.add(group);
  return group;
}

function snail(root) {
  const skin = '#aaa256';
  oval(root, skin, [0, -0.25, 0.47], [0.27, 0.29, 0.38]);
  const foot = part(root, 'foot', [0, -0.47, 0.06]);
  oval(foot, '#d4b972', [0, 0, 0], [0.38, 0.13, 0.92]);
  const shell = part(root, 'shell', [0, 0.06, -0.24]);
  oval(shell, '#ad5730', [0, 0, 0], [0.46, 0.56, 0.56]);
  for (const side of [-1, 1]) {
    let previous;
    for (let i = 0; i <= 26; i++) {
      const angle = i * 0.41;
      const radius = 0.43 - i * 0.014;
      const y = radius * Math.cos(angle);
      const z = radius * Math.sin(angle);
      const point = [side * (0.46 * Math.sqrt(1 - (radius / 0.56) ** 2) + 0.012), y, z];
      if (previous) rod(shell, '#f0b065', previous, point, 0.024, 0.024);
      previous = point;
    }
  }
  const tentacles = part(root, 'tentacles', [0, -0.08, 0.63]);
  for (const side of [-1, 1]) {
    const tip = [side * 0.25, 0.48, 0.21];
    rod(tentacles, skin, [side * 0.13, 0, 0], tip, 0.054, 0.032);
    oval(tentacles, '#362a26', tip, [0.057, 0.057, 0.057]);
    rod(tentacles, skin, [side * 0.17, -0.09, 0.05], [side * 0.33, 0.02, 0.22], 0.032, 0.016);
  }
}

function grasshopper(root) {
  const green = '#71943d';
  oval(root, green, [0, 0.02, -0.16], [0.23, 0.24, 0.83]);
  oval(root, '#8db353', [0, 0.16, 0.56], [0.25, 0.29, 0.31]);
  const antennae = part(root, 'antennae', [0, 0.3, 0.7]);
  const legs = part(root, 'hind_legs', [0, -0.05, -0.05]);
  const wings = part(root, 'wings', [0, 0.18, -0.22]);
  for (const side of [-1, 1]) {
    oval(root, '#323622', [side * 0.20, 0.29, 0.65], [0.095, 0.11, 0.10]);
    const joint = [side * 0.25, 0.24, 0.24];
    rod(antennae, '#495d2d', [side * 0.12, 0, 0], joint, 0.032, 0.020);
    rod(antennae, '#495d2d', joint, [side * 0.38, 0.38, 0.43], 0.020, 0.009);
    const knee = [side * 0.56, 0.27, -0.58];
    const ankle = [side * 0.66, -0.39, -0.12];
    rod(legs, '#8ca643', [side * 0.19, -0.06, 0.22], knee, 0.14, 0.07);
    rod(legs, '#577235', knee, ankle, 0.052, 0.025);
    rod(legs, '#577235', ankle, [side * 0.69, -0.4, 0.10], 0.031, 0.019);
    for (const z of [0.15, 0.42]) {
      const elbow = [side * 0.35, -0.20, z + 0.15];
      rod(root, green, [side * 0.14, -0.09, z], elbow, 0.043, 0.031);
      rod(root, green, elbow, [side * 0.45, -0.43, z + 0.24], 0.031, 0.017);
    }
    oval(wings, '#a9bb53', [side * 0.135, 0.033, -0.1], [0.13, 0.076, 0.76], side * 0.06);
    rod(wings, '#6c803c', [side * 0.13, 0.102, 0.41], [side * 0.17, 0.044, -0.76], 0.017, 0.008);
  }
}

function dragonfly(root) {
  oval(root, '#1d635c', [0, 0, 0.27], [0.19, 0.19, 0.36]);
  oval(root, '#398d70', [0, 0.05, 0.64], [0.21, 0.16, 0.16]);
  const eyes = part(root, 'eyes', [0, 0.1, 0.65]);
  const wings = part(root, 'wings', [0, 0.1, 0.23]);
  const abdomen = part(root, 'abdomen', [0, 0, 0.01]);
  for (let i = 0; i < 8; i++) {
    const radius = 0.118 - i * 0.009;
    oval(abdomen, i % 2 ? '#248c8c' : '#4aacaa', [0, 0, -i * 0.158], [radius, radius, 0.105]);
  }
  for (const side of [-1, 1]) {
    oval(eyes, '#24515d', [side * 0.16, 0, 0], [0.15, 0.15, 0.136]);
    oval(eyes, '#7bc9ac', [side * 0.21, 0.083, 0.052], [0.066, 0.047, 0.048]);
    for (const { z, length, width, color } of [
      { z: 0.19, length: 0.84, width: 0.15, color: '#b5e5dc' },
      { z: -0.21, length: 0.75, width: 0.21, color: '#8fccd2' },
    ]) {
      oval(wings, color, [side * length, 0, z], [length, 0.023, width], side * 0.04);
      rod(wings, '#478d8a', [side * 0.12, 0.021, z], [side * length * 1.81, 0.018, z - 0.035], 0.013, 0.005);
      oval(wings, '#498a86', [side * length * 1.76, 0.017, z + 0.027], [0.065, 0.01, 0.039]);
    }
    for (const z of [0.05, 0.22, 0.39]) {
      const knee = [side * 0.22, -0.19, z - 0.06];
      rod(root, '#285653', [side * 0.12, -0.064, z], knee, 0.028, 0.021);
      rod(root, '#285653', knee, [side * 0.29, -0.26, z + 0.13], 0.021, 0.012);
    }
  }
}

function crab(root) {
  const shell = part(root, 'carapace', [0, 0.21, 0]);
  const claws = part(root, 'claws', [0, 0, 0.65]);
  const legs = part(root, 'walking_legs', [0, -0.13, -0.1]);
  const orange = '#d35e36';
  const dark = '#a74936';
  oval(root, '#e6b17e', [0, -0.04, 0], [0.79, 0.20, 0.56]);
  oval(shell, orange, [0, 0, 0], [0.99, 0.29, 0.68]);
  oval(shell, '#eb8850', [0, 0.20, -0.10], [0.73, 0.10, 0.43]);
  for (const side of [-1, 1]) {
    const eye = [side * 0.38, 0.43, 0.58];
    rod(root, dark, [side * 0.32, 0.08, 0.44], eye, 0.082, 0.048);
    oval(root, '#27313a', eye, [0.082, 0.086, 0.073]);
    const elbow = [side * 1.02, 0, 0.12];
    const palm = [side * 0.92, 0.14, 0.47];
    rod(claws, dark, [side * 0.58, -0.03, -0.23], elbow, 0.11, 0.095);
    rod(claws, orange, elbow, palm, 0.105, 0.13);
    oval(claws, orange, palm, [0.22, 0.16, 0.30], side * 0.14);
    rod(claws, orange, [side * 1.07, 0.14, 0.61], [side * 0.99, 0.16, 0.99], 0.105, 0.035);
    rod(claws, '#ed915d', [side * 0.80, 0.12, 0.60], [side * 0.88, 0.14, 0.86], 0.078, 0.027);
    for (let i = 0; i < 4; i++) {
      const z = 0.46 - i * 0.29;
      const width = 1.13 - Math.abs(1.4 - i) * 0.13;
      const knee = [side * width, 0.16, z - 0.10];
      const ankle = [side * (width + 0.27), -0.09, z - 0.17];
      rod(legs, orange, [side * 0.59, 0, z], knee, 0.071, 0.048);
      rod(legs, dark, knee, ankle, 0.050, 0.035);
      rod(legs, orange, ankle, [side * (width + 0.39), -0.25, z - 0.20], 0.038, 0.010);
    }
  }
}

const requested = process.argv.slice(2);
for (const build of [snail, grasshopper, dragonfly, crab]) {
  if (requested.length && !requested.includes(build.name)) continue;
  const scene = new Scene();
  build(part(scene, build.name));
  const glb = await new GLTFExporter().parseAsync(scene, { binary: true });
  await writeFile(new URL(`../public/models/${build.name}.glb`, import.meta.url), Buffer.from(glb));
}
