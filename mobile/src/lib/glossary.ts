import raw from '@/data/glossary.json';

export type Entry = { name: string; text: string; wiki: string | null; source: { name: string; url: string } | null };
export const glossary = raw as Record<string, Entry>;

/** The first sentences of a Wikipedia article (CC BY-SA, always shown with a link back). */
export async function wikiIntro(title: string): Promise<{ text: string; url: string } | null> {
  const q = new URLSearchParams({
    action: 'query', format: 'json', prop: 'extracts|info', exintro: '1', explaintext: '1', exsentences: '3',
    inprop: 'url', redirects: '1', titles: title, origin: '*',
  });
  const r = await fetch(`https://en.wikipedia.org/w/api.php?${q}`);
  if (!r.ok) return null;
  const pages = (await r.json())?.query?.pages ?? {};
  const page = Object.values(pages)[0] as { extract?: string; fullurl?: string } | undefined;
  return page?.extract ? { text: page.extract.trim(), url: page.fullurl ?? `https://en.wikipedia.org/wiki/${encodeURIComponent(title)}` } : null;
}
