import world from './world.json';

export type CreatureId = keyof typeof world.creatures;

export type Creature = {
  id: CreatureId;
  name: string;
  modelPath: string;
  habitat: string;
  discovery: string;
};

export type Area = {
  id: string;
  name: string;
  description: string;
  creatures: readonly Creature[];
};

export function creatureById(id: CreatureId): Creature {
  return { id, ...world.creatures[id] };
}

export const areas: readonly Area[] = world.areas.map((area) => ({
  ...area,
  creatures: area.creatures.map((id) => {
    if (!Object.hasOwn(world.creatures, id)) throw new Error(`Sinh vật chưa được khai báo: ${id}`);
    return creatureById(id as CreatureId);
  }),
}));
