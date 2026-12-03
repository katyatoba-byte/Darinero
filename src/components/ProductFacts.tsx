import React from 'react';
import { Product } from '../types';
import { useContent } from '../content';

// One information model for every product page. All values come from the product's own fields.
export const priceLabel = (budget: string, vatNote?: string) => (budget ? (vatNote ? `${budget} ${vatNote}` : budget) : '');

export const deliveryLabel = (p: Product) =>
  p.individualDelivery ? 'До вашия офис или до всеки получател в страната' : 'До вашия офис';

export default function ProductFacts({ product }: { product: Product }) {
  const { settings } = useContent();
  const rows: [string, string][] = ([
    ['Цена на брой', priceLabel(product.budget, settings.priceVatNote)],
    ['Минимално количество', product.minQuantity],
    ['Срок за изработка', product.leadTime],
    ['Персонализация', product.personalizationType],
    ['Доставка', deliveryLabel(product)],
    ['Опаковка', product.boxStyle],
  ] as [string, string][]).filter(([, v]) => v);
  return (
    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-6 pt-8 border-t border-navy/5">
      {rows.map(([label, value]) => (
        <div key={label} className="space-y-1">
          <dt className="text-[10px] uppercase tracking-widest font-bold text-copper">{label}</dt>
          <dd className="text-navy font-bold">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
