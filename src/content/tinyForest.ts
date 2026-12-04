import type { CreatureId } from './world';

type ForestStation = {
  id: string;
  creatureId: CreatureId;
  name: string;
  clue: string;
  position: [number, number, number];
};

export const forestStations: readonly ForestStation[] = [
  {
    id: 'bitten-leaf',
    creatureId: 'ladybug',
    name: 'Chiếc lá có vết cắn',
    clue: 'Tìm chiếc lá xanh có mép khuyết bên lối mòn.',
    position: [-2.65, 0.85, 1.15],
  },
  {
    id: 'purple-flower',
    creatureId: 'butterfly',
    name: 'Bông hoa tím',
    clue: 'Tìm bông hoa tím ở phía bên kia lối mòn.',
    position: [2.65, 1.25, -0.95],
  },
];
