import type { CreatureId } from '../../content/world';

const key = (id: CreatureId) => `bioquest.tiny-forest.discovered.${id}`;

export function isSavedDiscovery(id: CreatureId) {
  try { return localStorage.getItem(key(id)) === '1'; } catch { return false; }
}

export function saveDiscovery(id: CreatureId) {
  try {
    if (!isSavedDiscovery(id)) localStorage.setItem(key(id), '1');
    return true;
  } catch { return false; }
}

export function recordForestFind(found: Set<CreatureId>, species: CreatureId) {
  if (found.has(species)) return false;
  found.add(species);
  return true;
}
