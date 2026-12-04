import { Suspense } from 'react';
import { Canvas, useLoader } from '@react-three/fiber';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Area, Creature } from '../../content/world';
import { forestStations } from '../../content/tinyForest';
import { ForestScenery, Leaf, Flower } from './ForestScenery';
import ArMapEntry from './ArMapEntry';
import './tiny-forest.css';

type Props = {
  area: Area;
  onSelect: (creature: Creature) => void;
  onBack: () => void;
  onEnterAr: () => void;
};

function ForestCreature({ creature }: { creature: Creature }) {
  const { scene } = useLoader(GLTFLoader, import.meta.env.BASE_URL + creature.modelPath);
  return <primitive object={scene} />;
}

export default function TinyForest({ area, onSelect, onBack, onEnterAr }: Props) {
  const stations = forestStations.flatMap((station) => {
    const creature = area.creatures.find(({ id }) => id === station.creatureId);
    return creature ? [{ ...station, creature }] : [];
  });

  return (
    <section className="tiny-forest" aria-labelledby="forest-title">
      <button className="back-button" type="button" onClick={onBack}>Về bản đồ khám phá</button>
      <div className="forest-heading">
        <h1 id="forest-title">{area.name}</h1>
        <p><strong>Nhiệm vụ</strong> · Tìm bọ rùa và bướm.</p>
        <div className="forest-mission-actions">
          <button className="action-button" type="button" onClick={onEnterAr}>Vào rừng AR</button>
          <ArMapEntry shareOnly />
        </div>
        <p>Theo lối mòn, tìm chiếc lá có vết cắn và bông hoa tím.</p>
      </div>
      <div className="forest-scene" role="group" aria-label="Cảnh rừng 3D với hai điểm khám phá">
        <Canvas
          orthographic
          camera={{ position: [0, 7.5, 12], near: 0.1, far: 60 }}
          dpr={[1, 1.5]}
          frameloop="demand"
          fallback={<p className="forest-fallback">Chọn điểm khám phá bên dưới để mở Creature Lab.</p>}
        >
          <color attach="background" args={['#bdd8a7']} />
          <fog attach="fog" args={['#bdd8a7', 14, 27]} />
          <hemisphereLight args={['#fff1cb', '#597a42', 2.3]} />
          <directionalLight position={[-4, 8, 5]} intensity={2.4} />
          <ForestScenery />
          {stations.map(({ id, creature, position }) => (
            <group key={id} position={position} onPointerUp={(event) => {
              event.stopPropagation();
              onSelect(creature);
            }}>
              <mesh position={[0, 0.025 - position[1], 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.92, 0.57, 1]}>
                <circleGeometry args={[1, 16]} />
                <meshBasicMaterial color="#425c34" transparent opacity={0.19} depthWrite={false} />
              </mesh>
              {id === 'bitten-leaf' ? <Leaf /> : <Flower />}
              <group position={[0, 0.43, 0]} scale={id === 'bitten-leaf' ? 0.44 : 0.38}>
                <Suspense fallback={null}><ForestCreature creature={creature} /></Suspense>
              </group>
            </group>
          ))}
        </Canvas>
      </div>
      <ul className="forest-stations">
        {stations.map(({ id, name, clue, creature }) => (
          <li key={id}>
            <button className="forest-station" type="button" onClick={() => onSelect(creature)}>
              <span className="forest-station-name">{name}</span>
              <span>{clue}</span>
              <strong>Vào bài {creature.name.toLowerCase()}</strong>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
