export const tinyForestArScene = 'tiny-forest-ar';
export const tinyForestScene = 'tiny-forest';

export function sceneUrl(scene: string) {
  const url = new URL(import.meta.env.BASE_URL, window.location.href);
  url.searchParams.set('scene', scene);
  return url;
}

export function tinyForestArUrl() {
  const configured = import.meta.env.VITE_TINY_FOREST_AR_URL?.trim();
  if (configured) {
    try {
      const url = new URL(configured);
      if (url.protocol === 'https:') return url;
    } catch {
      // Fall back to the local app route when the override is invalid.
    }
  }
  return sceneUrl(tinyForestArScene);
}
