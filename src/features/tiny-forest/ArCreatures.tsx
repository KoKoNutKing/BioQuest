import { useMemo, useRef } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import { Box3, Group, Vector3, type Mesh, type Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { crawlRadius, raycastLadybug } from './floorTracking';
import { updateButterflyFlight } from './butterflyFlight';

const contactShadowVertex = `
  varying vec2 shadowUv;
  void main() {
    shadowUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const contactShadowFragment = `
  varying vec2 shadowUv;
  void main() {
    float fade = 1.0 - smoothstep(0.06, 0.5, distance(shadowUv, vec2(0.5)));
    gl_FragColor = vec4(0.0, 0.0, 0.0, 0.23 * fade * fade);
  }
`;

function mountWingHinges(butterfly: Object3D) {
  return ['wing_left', 'wing_right'].map((name, index) => {
    const wing = butterfly.getObjectByName(name);
    if (!wing?.parent) return;
    // The GLB pivots suit the lab disassembly. Put the flight hinges where the wings meet the body.
    const hinge = new Group();
    hinge.position.set(index === 0 ? -0.14 : 0.14, 0.2, 0);
    wing.parent.add(hinge);
    wing.position.sub(hinge.position);
    hinge.add(wing);
    return hinge;
  });
}

function useModel(name: 'ladybug' | 'butterfly', size: number) {
  const { scene } = useLoader(GLTFLoader, import.meta.env.BASE_URL + `models/${name}.glb`);
  return useMemo(() => {
    const model = clone(scene);
    const bounds = new Box3().setFromObject(model, true);
    const center = bounds.getCenter(new Vector3());
    const dimensions = bounds.getSize(new Vector3());
    const scale = size / Math.max(dimensions.x, dimensions.z);
    const wingHinges = name === 'butterfly' ? mountWingHinges(model) : [];
    return {
      model, scale, offset: [-center.x, -bounds.min.y, -center.z] as const,
      bounds: dimensions.multiplyScalar(scale), wingHinges,
    };
  }, [name, scene, size]);
}

export function ArCreatures({ canInteract, onDiscover }: { canInteract: () => boolean; onDiscover: () => void }) {
  const ladybug = useModel('ladybug', 0.17);
  const butterfly = useModel('butterfly', 0.25);
  const bug = useRef<Group>(null);
  const flyer = useRef<Group>(null);
  const elapsed = useRef(0);
  useFrame((_, delta) => {
    if (!canInteract() || !bug.current || !flyer.current) return;
    elapsed.current += Math.min(delta, 0.05);
    const t = elapsed.current;
    const crawl = t * 1.1;
    bug.current.position.set(crawlRadius * Math.sin(crawl), 0, 0.065 * Math.cos(crawl));
    bug.current.rotation.y = Math.atan2(crawlRadius * Math.cos(crawl), -0.065 * Math.sin(crawl));
    const flap = updateButterflyFlight(flyer.current, t);
    butterfly.wingHinges.forEach((hinge, index) => {
      if (hinge) hinge.rotation.z = (index === 0 ? -1 : 1) * flap;
    });
  });

  return (
    <>
      <group ref={bug}>
        <mesh position={[0, 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[ladybug.bounds.x * 1.46, ladybug.bounds.z * 1.38]} />
          <shaderMaterial vertexShader={contactShadowVertex} fragmentShader={contactShadowFragment}
            transparent depthWrite={false} />
        </mesh>
        <group scale={ladybug.scale}>
          <primitive object={ladybug.model} position={ladybug.offset} />
        </group>
        <mesh position={[0, ladybug.bounds.y / 2, 0]} raycast={function (this: Mesh, raycaster, intersects) {
          raycastLadybug(this, raycaster, intersects, canInteract());
        }} onClick={(event) => {
          if (!canInteract()) return;
          event.stopPropagation();
          onDiscover();
        }}>
          <sphereGeometry args={[0.103, 12, 8]} />
          <meshBasicMaterial visible={false} />
        </mesh>
      </group>
      <group ref={flyer}>
        <group scale={butterfly.scale}>
          <primitive object={butterfly.model} position={butterfly.offset} />
        </group>
      </group>
    </>
  );
}
