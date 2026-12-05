import { Color, ConeGeometry, Group, IcosahedronGeometry, InstancedMesh, Mesh, MeshStandardMaterial,
  Object3D, PlaneGeometry, ShaderMaterial } from 'three';
import { createForestRandom, forestHuntConfig, forestSectorAngle, forestSectorCount } from './forestHunt';

export function addForestGround(root: Group, seed: number) {
  const radius = forestHuntConfig.floorRadius;
  const maxRadius = forestHuntConfig.maxFloorRadius;
  const opened = new Float32Array(forestSectorCount);
  const ground = new Mesh(new PlaneGeometry(maxRadius * 2.2, maxRadius * 2.2), new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uRadius: { value: radius }, uMaxRadius: { value: maxRadius }, uOpened: { value: opened },
      uTwist: { value: (seed % 317) / 47 },
    },
    vertexShader: `
      varying vec2 vGround;
      void main() {
        vGround = vec2(position.x, -position.y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vGround;
      uniform float uRadius;
      uniform float uMaxRadius;
      uniform float uOpened[${forestSectorCount}];
      uniform float uTwist;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
          mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      void main() {
        vec2 p = vGround / uRadius;
        float angle = atan(p.y, p.x + 0.00001);
        float turn = radians(360.0);
        float sectorAngle = turn / float(${forestSectorCount});
        float ripple = 0.035 * sin(angle * 5.0 + uTwist) + 0.026 * sin(angle * 9.0);
        float radius = length(vGround);
        float outer = uMaxRadius * (1.0 - ripple) - radius;
        float clearance = outer;
        // Measure distance to the closed wedges in the same coordinate system as the grass.
        for (int i = 0; i < ${forestSectorCount}; i++) {
          if (uOpened[i] < 0.5) {
            float middle = (float(i) + 0.5) * sectorAngle;
            float delta = abs(mod(angle - middle + 0.5 * turn, turn) - 0.5 * turn);
            float edge = delta - 0.5 * sectorAngle;
            clearance = min(clearance, radius * sin(clamp(edge, -1.57, 1.57)));
          }
        }
        float inner = uRadius * (1.0 - ripple) - radius;
        // One union and one noise field keep adjacent regions free of overlap seams.
        float alpha = smoothstep(0.0, 0.22 * uRadius, max(inner, clearance));
        if (alpha < 0.01) discard;
        float patches = noise(vGround * 3.5 + uTwist);
        float trail = 1.0 - smoothstep(0.10, 0.44, abs(p.x - 0.21 * sin(p.y * 3.0)));
        float dirt = smoothstep(0.37, 0.77, patches * 0.72 + trail * 0.37);
        float grain = noise(vGround * 94.0) * 0.14 + noise(vGround * 18.0) * 0.13;
        vec3 color = mix(vec3(0.13, 0.26, 0.063), vec3(0.43, 0.30, 0.16), dirt);
        gl_FragColor = vec4(color + grain, alpha * 0.96);
      }
    `,
  }));
  ground.rotation.x = -Math.PI / 2;
  ground.renderOrder = -1;
  root.add(ground);

  root.add(createGrass(seed, -1));
  return (sector: number) => {
    if (opened[sector]) return;
    opened[sector] = 1;
    root.add(createGrass(seed, sector));
  };
}

function createGrass(seed: number, sector: number) {
  const { floorRadius, maxFloorRadius } = forestHuntConfig;
  const random = createForestRandom(seed ^ Math.imul(sector + 2, 0x3f7a9371));
  const count = sector < 0 ? 48 : 24;
  const grass = new InstancedMesh(new ConeGeometry(0.028, 0.19, 4),
    new MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), count * 3);
  const blade = new Object3D();
  for (let i = 0; i < count; i += 1) {
    const angle = sector < 0 ? random() * 2 * Math.PI : (sector + 0.11 + random() * 0.78) * forestSectorAngle;
    const distance = sector < 0 ? floorRadius * (0.27 + random() * 0.62)
      : floorRadius + random() * (maxFloorRadius * 0.94 - floorRadius);
    const x = Math.cos(angle) * distance;
    const z = Math.sin(angle) * distance;
    for (let j = 0; j < 3; j += 1) {
      const height = 0.47 + random() * 0.65;
      blade.position.set(x + (j - 1) * 0.035, height * 0.075, z + (random() - 0.5) * 0.07);
      blade.rotation.set((random() - 0.5) * 0.55, angle, (j - 1) * 0.34);
      blade.scale.set(0.68, height, 0.72);
      blade.updateMatrix();
      grass.setMatrixAt(i * 3 + j, blade.matrix);
      grass.setColorAt(i * 3 + j, new Color().setHSL(0.24 + random() * 0.11, 0.5, 0.21 + random() * 0.26));
    }
  }
  return grass;
}

export function addForestFlowers(root: Group, color: number) {
  const head = new IcosahedronGeometry(1, 1);
  const flowers = [[0, 0.27, 0], [-0.12, 0.21, 0.07], [0.14, 0.24, -0.08]];
  const stems = new InstancedMesh(new ConeGeometry(0.014, 0.27, 5),
    new MeshStandardMaterial({ color: 0x48743d }), flowers.length);
  const petals = new InstancedMesh(head, new MeshStandardMaterial({ color, roughness: 0.78 }), flowers.length * 5);
  const centers = new InstancedMesh(head, new MeshStandardMaterial({ color: 0xf6ba38 }), flowers.length);
  const part = new Object3D();
  for (const [index, [x, height, z]] of flowers.entries()) {
    part.position.set(x, height / 2, z);
    part.rotation.y = 0;
    part.scale.set(1, height / 0.27, 1);
    part.updateMatrix();
    stems.setMatrixAt(index, part.matrix);
    for (let i = 0; i < 5; i += 1) {
      const angle = i * Math.PI * 2 / 5;
      part.position.set(x + 0.038 * Math.cos(angle), height, z + 0.038 * Math.sin(angle));
      part.scale.set(0.038, 0.018, 0.025);
      part.rotation.y = -angle;
      part.updateMatrix();
      petals.setMatrixAt(index * 5 + i, part.matrix);
    }
    part.position.set(x, height + 0.012, z);
    part.scale.set(0.024, 0.019, 0.024);
    part.updateMatrix();
    centers.setMatrixAt(index, part.matrix);
  }
  root.add(stems, petals, centers);
}
