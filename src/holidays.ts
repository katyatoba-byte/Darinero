// "Празници" menu: always lists the nearest holiday first.
const CHRISTMAS_LAST_ORDER_DAY = 20;

/** Orthodox Easter (valid 1900–2099). */
export function orthodoxEaster(year: number): Date {
  const d = (19 * (year % 19) + 15) % 30;
  const e = (2 * (year % 4) + 4 * (year % 7) - d + 34) % 7;
  return new Date(year, 2, 22 + d + e + 13);
}

const HOLIDAYS: { name: string; path: string; date: (year: number) => Date }[] = [
  { name: 'Коледа и Нова година', path: '/koledni-podaraci', date: y => new Date(y, 11, CHRISTMAS_LAST_ORDER_DAY) },
  { name: 'Баба Марта', path: '/podaraci-za-baba-marta', date: y => new Date(y, 2, 1) },
  { name: '8 март', path: '/korporativni-podaraci-8-mart', date: y => new Date(y, 2, 8) },
  { name: 'Великден', path: '/velikdenski-podaraci', date: orthodoxEaster },
];

export function holidayLinks(now: Date): { name: string; path: string }[] {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const next = (h: (typeof HOLIDAYS)[number]) => {
    const d = h.date(today.getFullYear());
    return (d >= today ? d : h.date(today.getFullYear() + 1)).getTime();
  };
  return [...HOLIDAYS].sort((a, b) => next(a) - next(b)).map(({ name, path }) => ({ name, path }));
}
