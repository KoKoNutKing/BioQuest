import type { Area, Creature } from '../../content/world';
import ArMapEntry from '../tiny-forest/ArMapEntry';

type WorldMapProps = {
  areas: readonly Area[];
  onSelect: (area: Area) => void;
  onOpenCreatureMap: () => void;
};

export function WorldMap({ areas, onSelect, onOpenCreatureMap }: WorldMapProps) {
  return (
    <>
      <h1>Bản đồ khám phá</h1>
      <ArMapEntry shareOnly />
      <ul className="area-list">
        {areas.map((area) => (
          <li key={area.id}>
            {area.creatures.length > 0 ? (
              <button className="area-card" onClick={() => onSelect(area)}>
                <strong>{area.name}</strong>
                <span>{area.description}</span>
                <span className="area-status">{area.id === 'tiny-forest' ? 'Mở nhiệm vụ' : 'Chọn sinh vật'}</span>
              </button>
            ) : (
              <div className="area-card unavailable">
                <strong>{area.name}</strong>
                <span>{area.description}</span>
                <span className="area-status">Sắp mở</span>
              </div>
            )}
          </li>
        ))}
      </ul>
      <button className="back-button" onClick={onOpenCreatureMap}>Xem bản đồ minh họa 3D</button>
    </>
  );
}

type AreaMapProps = {
  area: Area;
  onSelect: (creature: Creature) => void;
  onBack: () => void;
};

export function AreaMap({ area, onSelect, onBack }: AreaMapProps) {
  return (
    <>
      <button className="back-button" onClick={onBack}>← Về bản đồ khám phá</button>
      <p className="location">Bản đồ khám phá / Chọn sinh vật</p>
      <h1>{area.name}</h1>
      <ul className="area-list">
        {area.creatures.map((creature) => (
          <li key={creature.id}>
            <button className="area-card" onClick={() => onSelect(creature)}>
              <strong>{creature.name}</strong>
              <span>{creature.habitat}</span>
              <span className="area-status">Vào Creature Lab</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
