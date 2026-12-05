export const tinyForestArScene = 'tiny-forest-ar';
export const tinyForestScene = 'tiny-forest';

export function sceneUrl(scene: string) {
  const url = new URL(import.meta.env.BASE_URL, window.location.href);
  url.searchParams.set('scene', scene);
  return url;
}

function expeditionUrl(url: URL) {
  url.searchParams.set('scene', tinyForestArScene);
  url.searchParams.delete('mode');
  url.searchParams.delete('tracking');
  url.hash = '';
  return url;
}

function isLoopback(url: URL) {
  return /^(?:localhost\.?|.+\.localhost\.?|127\..*|\[::1\])$/i.test(url.hostname);
}

function phoneUrl(url: URL) {
  return url.protocol === 'https:' && !isLoopback(url) && !url.username && !url.password ? url : undefined;
}

function configuredPhoneUrl(value: string | undefined) {
  try {
    const url = phoneUrl(new URL(value?.trim() ?? ''));
    return url && expeditionUrl(url);
  } catch {
    return undefined;
  }
}

export function tinyForestLinks(page: string, base: string, hosted?: string, lan?: string) {
  const current = expeditionUrl(new URL(base, page));
  const override = configuredPhoneUrl(hosted);
  const qr = override ?? phoneUrl(current) ?? (isLoopback(current) ? configuredPhoneUrl(lan) : undefined);
  return { open: override ?? current, qr };
}
