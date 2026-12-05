import { lazy, Suspense, useState } from 'react';
import { areas, type Area, type Creature } from './content/world';
import { AreaMap, WorldMap } from './features/world-map/WorldMap';
import { tinyForestArScene, tinyForestScene } from './features/tiny-forest/arLinks';

const CreatureLab = lazy(() => import('./features/creature-lab/CreatureLab'));
const CreatureMap = lazy(() => import('./features/creature-map/CreatureMap'));
const TinyForest = lazy(() => import('./features/tiny-forest/TinyForest'));
const TinyForestAr = lazy(() => import('./features/tiny-forest/TinyForestAr'));
const ForestExpedition = lazy(() => import('./features/tiny-forest/ForestExpedition'));
const CameraCheck = lazy(() => import('./features/tiny-forest/CameraCheck'));

type Screen =
  | { name: 'world-map' }
  | { name: 'creature-map' }
  | { name: 'tiny-forest-ar'; area: Area }
  | { name: 'legacy-forest-ar' }
  | { name: 'camera-check' }
  | { name: 'area-map'; area: Area }
  | { name: 'creature-lab'; area: Area; creature: Creature };

function initialScreen(): Screen {
  const params = new URLSearchParams(window.location.search);
  const scene = params.get('scene');
  const area = areas.find(({ id }) => id === tinyForestScene);
  if (scene === tinyForestArScene && area) {
    if (params.get('mode') === 'camera') return { name: 'camera-check' };
    if (params.get('mode') === 'image' || params.has('tracking')) return { name: 'legacy-forest-ar' };
    return { name: 'tiny-forest-ar', area };
  }
  const selectedArea = areas.find(({ id, creatures }) => id === scene && creatures.length > 0);
  return selectedArea ? { name: 'area-map', area: selectedArea } : { name: 'world-map' };
}

export function App() {
  const [screen, setScreen] = useState<Screen>(initialScreen);
  const goBack = () => setScreen({ name: 'world-map' });
  const openLab = (area: Area, creature: Creature) => setScreen({ name: 'creature-lab', area, creature });

  return (
    <div className="shell">
      <header className="brand">BioQuest</header>
      <main>
        {screen.name === 'camera-check' && (
          <Suspense fallback={<p role="status">Đang mở kiểm tra camera…</p>}>
            <CameraCheck />
          </Suspense>
        )}
        {screen.name === 'tiny-forest-ar' && (
          <Suspense fallback={<p role="status">Đang mở Tiny Forest AR…</p>}>
            <ForestExpedition area={screen.area} onBack={goBack} onSelect={(creature) => openLab(screen.area, creature)} />
          </Suspense>
        )}
        {screen.name === 'legacy-forest-ar' && (
          <Suspense fallback={<p role="status">Đang mở Tiny Forest AR…</p>}>
            <TinyForestAr />
          </Suspense>
        )}
        {screen.name === 'creature-lab' && (
          <Suspense fallback={<p role="status">Đang mở Creature Lab…</p>}>
            <CreatureLab area={screen.area} creature={screen.creature} onBack={() => setScreen({ name: 'area-map', area: screen.area })} />
          </Suspense>
        )}
        {screen.name === 'creature-map' && (
          <Suspense fallback={<p role="status">Đang mở bản đồ 3D…</p>}>
            <CreatureMap onBack={goBack} />
          </Suspense>
        )}
        {screen.name === 'area-map' && (
          screen.area.id === 'tiny-forest' ? (
            <Suspense fallback={<p role="status">Đang mở Tiny Forest…</p>}>
              <TinyForest area={screen.area} onSelect={(creature) => openLab(screen.area, creature)} onBack={goBack}
                onEnterAr={() => setScreen({ name: 'tiny-forest-ar', area: screen.area })} />
            </Suspense>
          ) : <AreaMap area={screen.area} onSelect={(creature) => openLab(screen.area, creature)} onBack={goBack} />
        )}
        {screen.name === 'world-map' && (
          <WorldMap
            areas={areas}
            onSelect={(area) => setScreen({ name: 'area-map', area })}
            onOpenCreatureMap={() => setScreen({ name: 'creature-map' })}
          />
        )}
      </main>
    </div>
  );
}
