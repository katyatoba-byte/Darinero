import type { CaseStudy } from './content';

const MAP: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p',
  р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sht', ъ: 'a', ь: 'y', ю: 'yu', я: 'ya',
};

export function slugify(text: string): string {
  return text.toLowerCase().split('').map(ch => MAP[ch] ?? ch).join('')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

export interface Industry { name: string; slug: string; count: number }

/** Industries taken from the case studies (field "Индустрия"), most projects first. */
export function getIndustries(caseStudies: CaseStudy[]): Industry[] {
  const map = new Map<string, Industry>();
  for (const cs of caseStudies) {
    const name = (cs.industry || '').trim();
    if (!name) continue;
    const slug = slugify(name);
    const cur = map.get(slug);
    if (cur) cur.count++; else map.set(slug, { name, slug, count: 1 });
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'bg'));
}
