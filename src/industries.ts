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

/**
 * Broad groups for the filter. The admin field "Индустрия" stays free text; its value is
 * matched here by keyword (first match wins). Anything unmatched becomes its own group.
 */
const GROUPS: { name: string; match: RegExp }[] = [
  { name: 'Фармация и здравеопазване', match: /фарма|здрав|медиц/i },
  { name: 'Логистика и куриерски услуги', match: /логист|куриер|транспорт|спедиц/i },
  { name: 'Образование', match: /образов|училищ|университет|детск/i },
  { name: 'IT, телекомуникации и аутсорсинг', match: /телеком|аутсорс|софтуер|технолог|(^|[^a-z])(it|bpo)([^a-z]|$)/i },
  { name: 'Производство и промишленост', match: /производ|промишл|индустри|добив/i },
  { name: 'Финанси, имоти и бизнес услуги', match: /финанс|банк|застрах|имот|бизнес|консулт|счетовод|(^|[^a-z])hr([^a-z]|$)/i },
];

/** Broad group name for a case study's industry ('' when the field is empty). */
export function industryGroup(industry?: string): string {
  const name = (industry || '').trim();
  return GROUPS.find(g => g.match.test(name))?.name ?? name;
}

/** Industry groups that have case studies, most projects first. */
export function getIndustries(caseStudies: CaseStudy[]): Industry[] {
  const map = new Map<string, Industry>();
  for (const cs of caseStudies) {
    const name = industryGroup(cs.industry);
    if (!name) continue;
    const slug = slugify(name);
    const cur = map.get(slug);
    if (cur) cur.count++; else map.set(slug, { name, slug, count: 1 });
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'bg'));
}

/** Group for a ?industriya= value; links to the old, narrower industries still work. */
export function findIndustry(caseStudies: CaseStudy[], param: string | null): Industry | null {
  if (!param) return null;
  const groups = getIndustries(caseStudies);
  const old = caseStudies.find(cs => slugify((cs.industry || '').trim()) === param);
  const slug = old ? slugify(industryGroup(old.industry)) : param;
  return groups.find(g => g.slug === param) ?? groups.find(g => g.slug === slug) ?? null;
}
