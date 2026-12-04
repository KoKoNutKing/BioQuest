import { useLayoutEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { OrthographicCamera, Shape } from 'three';

const leafShape = new Shape()
  .moveTo(-1.15, 0)
  .quadraticCurveTo(-0.55, 0.9, 0.42, 0.61)
  .quadraticCurveTo(0.35, 0.28, 0.66, 0.33)
  .quadraticCurveTo(0.9, 0.23, 1.15, 0)
  .quadraticCurveTo(0.1, -0.96, -1.15, 0);

export function Leaf() {
  return (
    <group>
      <mesh position={[0, -0.48, 0]}>
        <cylinderGeometry args={[0.07, 0.13, 0.96, 6]} />
        <meshStandardMaterial color="#47682d" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, -0.24]}>
        <extrudeGeometry args={[leafShape, { depth: 0.07, bevelEnabled: false }]} />
        <meshStandardMaterial color="#95bd3a" />
      </mesh>
      <mesh position={[0, 0.09, 0]} rotation={[0, -0.24, Math.PI / 2]}>
        <cylinderGeometry args={[0.025, 0.045, 1.8, 5]} />
        <meshStandardMaterial color="#d2dc68" />
      </mesh>
    </group>
  );
}

export function Flower() {
  return (
    <group>
      <mesh position={[0, -0.61, 0]}>
        <cylinderGeometry args={[0.055, 0.11, 1.23, 6]} />
        <meshStandardMaterial color="#466f32" />
      </mesh>
      {Array.from({ length: 6 }, (_, index) => index * Math.PI / 3).map((angle) => (
        <group rotation={[0, angle, 0]} key={angle}>
          <mesh position={[0.55, 0, 0]} scale={[0.57, 0.17, 0.29]}>
            <sphereGeometry args={[1, 8, 5]} />
            <meshStandardMaterial color="#aa69ca" flatShading />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.11, 0]} scale={[0.34, 0.17, 0.34]}>
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial color="#efbc54" flatShading />
      </mesh>
    </group>
  );
}

const trees: [number, number, number, string][] = [
  [-5.3, -1.5, 3.3, '#345e3c'],
  [-4.65, -4, 3.7, '#497a44'],
  [-2.9, -5.2, 3.4, '#5d8747'],
  [-0.6, -5.9, 3.25, '#3c6d42'],
  [1.6, -6.1, 4.2, '#416f42'],
  [3.9, -4.8, 3.8, '#527d44'],
  [5.35, -2.65, 3.4, '#2e6140'],
];

const understory = Array.from({ length: 32 }, (_, index) => {
  const side = index % 2 ? 1 : -1;
  const radius = 0.14 + (index * 13 % 9) * 0.045;
  const x = side * (1.9 + (index * 17 % 38) / 10);
  const z = -5 + (index * 23 % 97) / 10;
  return { x, z, radius, color: ['#688d42', '#8fab45', '#3c7147'][index % 3] };
});

export function ForestScenery() {
  const { camera, size, invalidate } = useThree();
  useLayoutEffect(() => {
    if (!(camera instanceof OrthographicCamera) || !size.width || !size.height) return;
    camera.zoom = Math.min(size.width / 10.8, size.height / 6.2);
    camera.lookAt(0, 0.75, 0);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, size.width, size.height, invalidate]);

  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[14, 30]} />
        <meshStandardMaterial color="#7e9d54" />
      </mesh>
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, -0.22]} scale={[1.65, 8.1, 1]}>
        <circleGeometry args={[1, 20]} />
        <meshStandardMaterial color="#c5aa76" />
      </mesh>
      {trees.map(([x, z, height, color]) => (
        <group key={x} position={[x, 0, z]}>
          <mesh position={[0, height * 0.42, 0]}>
            <cylinderGeometry args={[0.19, 0.34, height * 0.84, 7]} />
            <meshStandardMaterial color="#70563e" flatShading />
          </mesh>
          <mesh position={[0, height, 0]} scale={[1.4, 1.07, 1.25]}>
            <icosahedronGeometry args={[1, 1]} />
            <meshStandardMaterial color={color} flatShading />
          </mesh>
        </group>
      ))}
      {understory.map(({ x, z, radius, color }, index) => (
        <mesh key={index} position={[x, radius * 0.44, z]} scale={[radius, radius * 0.72, radius]}>
          <icosahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color={color} flatShading />
        </mesh>
      ))}
    </>
  );
}
