import { Color, ConeGeometry, Group, IcosahedronGeometry, InstancedMesh, Mesh, MeshStandardMaterial,
  Object3D, PlaneGeometry, ShaderMaterial } from 'three';
import { createForestRandom, forestHuntConfig } from './forestHunt';

export function addForestGround(root: Group, seed: number) {
  const radius = forestHuntConfig.floorRadius;
  const ground = new Mesh(new PlaneGeometry(radius * 2.2, radius * 2.2), new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uRadius: { value: radius }, uTwist: { value: (seed % 317) / 47 } },
    vertexShader: `
      varying vec2 vGround;
      void main() {
        vGround = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vGround;
      uniform float uRadius;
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
        float angle = atan(p.y, p.x);
        float edge = length(p) + 0.035 * sin(angle * 5.0 + uTwist) + 0.026 * sin(angle * 9.0);
        float alpha = 1.0 - smoothstep(0.79, 1.01, edge);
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

  const random = createForestRandom(seed ^ 0x3f7a9371);
  const grass = new InstancedMesh(new ConeGeometry(0.028, 0.19, 4),
    new MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), 144);
  const blade = new Object3D();
  for (let i = 0; i < 48; i += 1) {
    const angle = random() * 2 * Math.PI;
    const distance = radius * (0.27 + random() * 0.62);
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
  root.add(grass);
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
