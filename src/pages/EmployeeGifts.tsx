import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Award, Cake, Flower2, Star, TreePine, UserPlus } from 'lucide-react';
import { track } from '../analytics';
import { useContent } from '../content';
import { EMPLOYEES_CATEGORY } from '../paths';
import Breadcrumbs from '../components/Breadcrumbs';
import { OfferForm, OfferModal, useOfferModal } from '../components/LeadForms';

// Gifts for employees all year round: choose an occasion, see the terms, ask for an offer.
// Title, intro and Google texts come from the category in the admin; budgets come from the products.
// Keep the occasions and facts in step with employee_gifts_html() in public/_seo.php.
const OCCASIONS = [
  { icon: Cake, title: 'Рожден ден', product: 'employee-birthday' },
  { icon: UserPlus, title: 'Нов служител', product: 'employee-onboarding' },
  { icon: Award, title: 'Годишнина във фирмата', product: 'employee-anniversary-event' },
  { icon: Star, title: 'Служител на месеца', product: 'employee-of-month' },
  { icon: Flower2, title: '8 март', to: '/korporativni-podaraci-8-mart', note: 'Подаръци за служителките' },
  { icon: TreePine, title: 'Коледа', product: 'christmas-employees-gifts' },
];
const MORE = [
  { title: 'Баба Марта', to: '/podaraci-za-baba-marta' },
  { title: 'Великден', to: '/velikdenski-podaraci' },
  { title: '15 септември', to: '/case-study/komplekti-15-septemvri-75-deca' },
  { title: 'Готов комплект „Годишнина“', to: '/product/ready-anniversary' },
];
const FACTS = [
  { label: 'Количество', value: 'Обикновено от 15 броя' },
  { label: 'С ваше лого', value: 'Обикновено 1–3 седмици' },
  { label: 'Без персонализация', value: 'До няколко дни' },
  { label: 'Доставка', value: 'До офиса или до дома на всеки' },
];
// Photos of our own orders. Each one leads to its project or product.
const PHOTOS = [
  { title: 'Комплект за 15 септември', alt: 'Подаръчен комплект за 15 септември за деца на служители', img: '/images/case-studies/na-dobar-chas-komplekt.jpg', to: '/case-study/komplekti-15-septemvri-75-deca' },
  { title: 'Вино, шоколад и дъска с гравирано лого', alt: 'Подаръчна кутия за служители с вино, шоколад и дървена дъска', img: '/api/img.php?f=1586dd5d0efb97430ff18291.jpg', to: '/case-study/industrialna-kompania-koleda-935-komplekta' },
  { title: 'Бонбони с персонализиран таг', alt: 'Занаятчийски бонбони с персонализиран таг и панделка', img: '/api/img.php?f=c7716f316a0a600cdd2097c3.jpg', to: '/product/zanayatchiyski-bonboni-personaliziran-tag' },
  { title: 'Занаятчийски бонбони с лого', alt: 'Занаятчийски бонбони с персонализиран таг и синя панделка', img: '/api/img.php?f=ec023bafca9d31c26a794975.jpg', to: '/case-study/zanayatchiyski-bonboni-koledno-parti' },
  { title: 'Вино, шоколад и играчка с лого', alt: 'Коледен комплект с вино, шоколад и дървена играчка с лого', img: '/api/img.php?f=035d7eee51d947e720102754.jpg', to: '/case-study/450-korporativni-koledni-podaraka' },
  { title: 'Гравирани дървени играчки', alt: 'Гравирани дървени играчки със златиста панделка', img: '/api/img.php?f=45a1af3cf24150bd4913d184.jpg', to: '/case-study/450-korporativni-koledni-podaraka' },
];
const ctx = { occasion: 'Подаръци за служители', occasionSlug: 'podaraci-za-sluzhiteli' };

// „от 15 € до 40 €“ and „15 - 35 €“ both become „15–40 €“ style.
const shortBudget = (b?: string) => (b || '').replace(/^от\s*(\d+)\s*€?\s*до\s*/i, '$1–').replace(/(\d)\s*-\s*(\d)/, '$1–$2');

export default function EmployeeGifts() {
  const { categories, products } = useContent();
  const offer = useOfferModal();
  const category = categories.find(c => c.id === EMPLOYEES_CATEGORY);
  useEffect(() => { if (category) track('view_item_list', { item_list_id: category.id, item_list_name: category.title }); }, [category?.id]);
  const title = category?.title || 'Корпоративни подаръци за служители';
  const occasions = OCCASIONS.flatMap(o => {
    if (o.to) return [{ ...o, to: o.to, text: o.note || '' }];
    const p = products.find(x => x.id === o.product);
    return p ? [{ ...o, to: `/product/${p.id}`, text: shortBudget(p.budget) }] : [];
  });

  return (
    <main className="pt-32">
      <section className="px-6 md:px-12 lg:px-24 pt-16 pb-14 bg-offwhite">
        <div className="max-w-7xl mx-auto">
          <Breadcrumbs items={[{ label: 'Каталог', to: '/categories' }, { label: title }]} />
          <h1 className="text-4xl md:text-6xl mb-6 max-w-4xl">{title}</h1>
          <p className="text-xl text-charcoal font-light leading-relaxed max-w-2xl mb-10">{category?.description}</p>
          <button type="button" onClick={() => offer.open(ctx)} className="btn-premium">Поискайте оферта</button>
        </div>
      </section>

      <section className="px-6 md:px-12 lg:px-24 py-16 md:py-20 bg-white">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-3xl md:text-5xl mb-10">Какъв е поводът?</h2>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
            {occasions.map(o => (
              <Link key={o.title} to={o.to} className="group bg-offwhite border border-navy/10 hover:border-copper p-5 md:p-8 transition-colors">
                <o.icon size={28} className="text-copper mb-5" aria-hidden="true" />
                <h3 className="text-xl md:text-2xl font-serif text-navy mb-2 group-hover:text-copper transition-colors">{o.title}</h3>
                <p className="text-charcoal">{o.text}</p>
              </Link>
            ))}
          </div>
          <p className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-charcoal">
            <span>Още поводи:</span>
            {MORE.map(m => <Link key={m.to} to={m.to} className="text-navy hover:text-copper underline underline-offset-4">{m.title}</Link>)}
          </p>
        </div>
      </section>

      <section className="px-6 md:px-12 lg:px-24 py-14 bg-navy text-white">
        <div className="max-w-7xl mx-auto">
          <h2 className="sr-only">Условия накратко</h2>
          <dl className="grid grid-cols-2 lg:grid-cols-4 gap-8">
            {FACTS.map(f => (
              <div key={f.label}>
                <dt className="text-white/70 text-sm mb-2">{f.label}</dt>
                <dd className="text-lg md:text-xl font-serif">{f.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="px-6 md:px-12 lg:px-24 py-16 md:py-20 bg-white">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-3xl md:text-5xl mb-10">Подаръци, които сме изработили</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 md:gap-8">
            {PHOTOS.map(p => (
              <Link key={p.img} to={p.to} className="group bg-offwhite">
                <div className="aspect-[4/3] overflow-hidden">
                  <img src={p.img} alt={p.alt} loading="lazy" className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-105" />
                </div>
                <h3 className="p-4 md:p-6 font-serif text-base md:text-lg text-navy group-hover:text-copper transition-colors">{p.title}</h3>
              </Link>
            ))}
          </div>
          <p className="mt-8"><Link to="/case-studies" className="text-navy hover:text-copper underline underline-offset-4">Вижте всички проекти</Link></p>
        </div>
      </section>

      <section className="section-padding bg-offwhite">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-3xl md:text-4xl mb-10 text-center">Кажете ни повода, броя и бюджета</h2>
          <OfferForm context={ctx} />
        </div>
      </section>
      <OfferModal ctl={offer} />
    </main>
  );
}
