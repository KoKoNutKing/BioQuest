import { Suspense } from 'react';
import { Canvas, useLoader } from '@react-three/fiber';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Area, Creature } from '../../content/world';
import { forestStations } from '../../content/tinyForest';
import { ForestScenery, Leaf, Flower } from './ForestScenery';
import ArMapEntry from './ArMapEntry';
import { isSavedDiscovery } from './forestDiscoveries';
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
  const saved = area.creatures.filter(({ id }) => isSavedDiscovery(id));

  return (
    <section className="tiny-forest" aria-labelledby="forest-title">
      <button className="back-button" type="button" onClick={onBack}>Về bản đồ khám phá</button>
      <div className="forest-heading">
        <h1 id="forest-title">{area.name}</h1>
        <p><strong>Nhiệm vụ</strong> · Tìm {stations.length} loài ở các sinh cảnh trong rừng.</p>
        <div className="forest-mission-actions">
          <button className="action-button" type="button" onClick={onEnterAr}>Vào rừng AR</button>
          <ArMapEntry shareOnly />
        </div>
      </div>
      <div className="forest-scene" role="group" aria-label={`Cảnh rừng 3D với ${stations.length} điểm khám phá`}>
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
          {stations.map(({ id, creature, position, modelScale }) => (
            <group key={id} position={position} onPointerUp={(event) => {
              event.stopPropagation();
              onSelect(creature);
            }}>
              <mesh position={[0, 0.025 - position[1], 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.92, 0.57, 1]}>
                <circleGeometry args={[1, 16]} />
                <meshBasicMaterial color="#425c34" transparent opacity={0.19} depthWrite={false} />
              </mesh>
              {id === 'bitten-leaf' && <Leaf />}
              {id === 'purple-flower' && <Flower />}
              <group position={[0, modelScale === undefined ? 0.43 : 0, 0]} scale={modelScale ?? (id === 'bitten-leaf' ? 0.44 : 0.38)}>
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
      {saved.length > 0 && (
        <section aria-labelledby="forest-journal-title">
          <h2 id="forest-journal-title">Sổ khám phá AR</h2>
          <ul className="forest-stations">
            {saved.map((creature) => (
              <li key={creature.id}>
                <button className="forest-station" type="button" onClick={() => onSelect(creature)}>
                  <span className="forest-station-name">{creature.name}</span>
                  <span>{creature.habitat}</span>
                  <strong>Mở trong Creature Lab</strong>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </section>
  );
}
