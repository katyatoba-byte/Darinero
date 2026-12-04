import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useContent } from '../content';
import { budgetBucket, quantityBucket, OfferContext } from './LeadForms';
import { track } from '../analytics';

const VAT = 0.2;
const eur = (n: number) => n.toLocaleString('bg-BG', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
// Lowest number in a product budget such as "50 - 90 €" or "от 15 € до 40 €".
const lowPrice = (b?: string) => { const m = (b || '').match(/\d+(?:[.,]\d+)?/); return m ? parseFloat(m[0].replace(',', '.')) : 0; };

// Planning calculator: number of gifts × (gift budget + extra personalization), without and with 20% VAT.
// "Use" either hands the result to a form on the same page (onApply) or opens /contact with it.
export default function BudgetCalculator({ onApply }: { onApply?: (ctx: OfferContext) => void }) {
  const { products } = useContent();
  const navigate = useNavigate();
  const [qty, setQty] = useState(50);
  const [productId, setProductId] = useState('');
  const [price, setPrice] = useState(25);
  const [extra, setExtra] = useState(0);
  const product = products.find(p => p.id === productId);
  const net = Math.max(0, qty) * (Math.max(0, price) + Math.max(0, extra));
  const field = 'w-full bg-white border border-navy/10 px-4 py-3 outline-none focus:border-copper';
  const label = 'text-[10px] uppercase tracking-widest font-bold text-navy/50 block mb-2';

  const pick = (id: string) => {
    setProductId(id);
    const p = products.find(x => x.id === id);
    if (p && lowPrice(p.budget)) setPrice(lowPrice(p.budget));
  };

  const apply = () => {
    track('budget_calculated', { quantity: qty, unit_budget: price + extra, value: net, currency: 'EUR', item_name: product?.title });
    track('quote_click', { location: 'calculator' });
    const ctx: OfferContext = {
      product: product?.title || '',
      quantity: quantityBucket(qty),
      budget: budgetBucket(price + extra),
      message: `Калкулатор: ${qty} бр. × (${eur(price)} подарък + ${eur(extra)} персонализация) = ${eur(net)} без ДДС.`,
    };
    if (onApply) { onApply(ctx); return; }
    const q = new URLSearchParams({ kolichestvo: String(qty), budzhet: String(price + extra), ...(product ? { podarak: product.id } : {}) });
    navigate('/contact?' + q.toString() + '#oferta');
  };

  return (
    <div className="bg-offwhite p-6 md:p-10 border border-navy/5">
      <span className="text-copper uppercase tracking-[0.3em] text-xs font-bold block mb-3">Калкулатор</span>
      <h2 className="text-3xl font-serif text-navy mb-8">Калкулатор за корпоративни подаръци</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="md:col-span-2">
          <label className={label} htmlFor="calc-product">Продукт (по избор)</label>
          <select id="calc-product" className={field} value={productId} onChange={e => pick(e.target.value)}>
            <option value="">— собствен бюджет —</option>
            {products.map(p => <option key={p.id} value={p.id}>{p.title}{p.budget ? ` (${p.budget})` : ''}</option>)}
          </select>
        </div>
        <div>
          <label className={label} htmlFor="calc-qty">Брой подаръци</label>
          <input id="calc-qty" type="number" min={1} step={1} className={field} value={qty} onChange={e => setQty(parseInt(e.target.value) || 0)} />
        </div>
        <div>
          <label className={label} htmlFor="calc-price">Бюджет на подарък (€ без ДДС)</label>
          <input id="calc-price" type="number" min={0} step={0.5} className={field} value={price} onChange={e => setPrice(parseFloat(e.target.value) || 0)} />
        </div>
        <div className="md:col-span-2">
          <label className={label} htmlFor="calc-extra">Допълнителна персонализация на брой (€ без ДДС)</label>
          <input id="calc-extra" type="number" min={0} step={0.5} className={field} value={extra} onChange={e => setExtra(parseFloat(e.target.value) || 0)} />
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-6 mt-8 pt-8 border-t border-navy/10">
        <div><dt className={label}>Общ бюджет без ДДС</dt><dd className="text-3xl font-serif text-navy">{eur(net)}</dd></div>
        <div><dt className={label}>Общ бюджет с 20% ДДС</dt><dd className="text-3xl font-serif text-navy">{eur(net * (1 + VAT))}</dd></div>
      </dl>
      <p className="text-xs text-charcoal/70 mt-6">Ориентировъчна калкулация за планиране. Не включва доставка и не е оферта – точната цена ви изпращаме в офертата.</p>
      <button type="button" onClick={apply} className="btn-premium bg-navy text-white hover:bg-copper w-full mt-6">Поискайте оферта с тези параметри</button>
    </div>
  );
}
