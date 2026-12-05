import type { CreatureId } from './world';

type ForestStation = {
  id: string;
  creatureId: CreatureId;
  name: string;
  clue: string;
  position: [number, number, number];
  modelScale?: number;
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
  {
    id: 'mossy-rock',
    creatureId: 'snail',
    name: 'Bãi đá rêu',
    clue: 'Tìm vỏ xoắn bên tảng đá thấp.',
    position: [-3.5, 0.34, -2.25],
    modelScale: 0.47,
  },
  {
    id: 'tall-grass',
    creatureId: 'grasshopper',
    name: 'Bãi cỏ cao',
    clue: 'Tìm đôi chân sau dài giữa các ngọn cỏ.',
    position: [3.75, 0.30, 2.1],
    modelScale: 0.44,
  },
  {
    id: 'pond-trail',
    creatureId: 'dragonfly',
    name: 'Lối ven ao',
    clue: 'Tìm hai đôi cánh bên cành cao.',
    position: [0.25, 1.16, -3.45],
    modelScale: 0.40,
  },
];
