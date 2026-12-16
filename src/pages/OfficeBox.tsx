import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Coffee, Cookie, Leaf, Sparkles, Cake, UserPlus, Award, Send, ChevronDown } from 'lucide-react';
import Breadcrumbs from '../components/Breadcrumbs';
import { ConsentText } from '../components/LeadForms';
import { useContent } from '../content';
import { getRememberedLead } from '../leads';
import { submitInquiry } from '../inquiry';
import { track } from '../analytics';

// Monthly office box + year-round employee gifts. The text is mirrored for search engines in public/_seo.php (case 'kutia-za-ofisa').
const CONTENTS = [
  { icon: Coffee, title: 'Кафе и чай', text: 'Подбрани кафета и чайове за общата кухня.' },
  { icon: Cookie, title: 'Нещо сладко', text: 'Шоколад, бисквити и дребни изкушения за споделяне.' },
  { icon: Leaf, title: 'Български вкусове', text: 'Гурме продукти от малки български производители.' },
  { icon: Sparkles, title: 'Сезонен акцент', text: 'Различна изненада според месеца и празниците в него.' },
];
const STEPS = [
  { title: 'Разказвате ни за екипа', text: 'Колко сте, какво обичате и какво не бива да има в кутията.' },
  { title: 'Подготвяме предложение', text: 'Съдържание и месечна цена според броя хора и бюджета ви.' },
  { title: 'Доставяме всеки месец', text: 'Кутията пристига в офиса, без да поръчвате отново.' },
];
const OCCASIONS = [
  { icon: Cake, title: 'Рождени дни', text: 'Подарък за всеки колега, с картичка с неговото име.' },
  { icon: UserPlus, title: 'Нови служители', text: 'Кутия за добре дошли за първия работен ден.' },
  { icon: Award, title: 'Лични поводи', text: 'Юбилей във фирмата, сватба, бебе или пенсиониране.' },
];
const LEVELS = [
  { price: 12, name: 'Жест', text: 'Малък знак на внимание с картичка.' },
  { price: 20, name: 'Внимание', text: 'Комплект от няколко продукта в подаръчна кутия.' },
  { price: 35, name: 'Специален повод', text: 'По-богата кутия за юбилеи и важни моменти.' },
];
const FAQS = [
  { question: 'Колко струва кутията за офиса?', answer: 'Цената зависи от броя хора и съдържанието. Кажете ни колко сте и какъв е месечният ви бюджет и ще ви изпратим предложение до 1 работен ден.' },
  { question: 'Еднакво ли е съдържанието всеки месец?', answer: 'Не е задължително. Можем да сменяме продуктите всеки месец или да запазим любимите на екипа.' },
  { question: 'Може ли кутията да е с нашето лого?', answer: 'Да. Можем да добавим логото ви върху кутията, картичката или етикетите. Уточняваме вариантите в офертата.' },
  { question: 'Можем ли да добавим и подаръци за рождени дни?', answer: 'Да. Подаръците за рождени дни, нови служители и лични поводи могат да вървят заедно с кутията за офиса или отделно.' },
];
const TEAM = ['до 20', '21–50', '51–100', '101–300', 'над 300'];
const WANTS = ['Месечна кутия за офиса', 'Рождени дни на служители', 'Нови служители', 'Лични поводи'];
const input = 'w-full bg-transparent border-b border-navy/20 py-2 outline-none focus:border-copper transition-colors';
const label = 'text-[11px] uppercase tracking-widest font-bold text-navy/70 block';
const eur = (n: number) => n.toLocaleString('bg-BG') + ' €';

const OfficeBox = () => {
  const { settings } = useContent();
  const lead = getRememberedLead();
  const [form, setForm] = useState({ name: lead?.name || '', company: lead?.company || '', email: lead?.email || '', phone: '', employees: '', message: '', consent: false, website: '' });
  const [wants, setWants] = useState<string[]>([WANTS[0]]);
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState('');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [people, setPeople] = useState(50);
  const [joiners, setJoiners] = useState(5);
  const [level, setLevel] = useState(20);
  const gifts = Math.max(0, people) + Math.max(0, joiners);

  const set = (k: 'name' | 'company' | 'email' | 'phone' | 'employees' | 'message' | 'website') => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm(f => ({ ...f, [k]: e.target.value }));
  const toForm = () => { track('quote_click', { location: 'kutia-za-ofisa' }); document.getElementById('plan')?.scrollIntoView({ behavior: 'smooth' }); };
  const useCalc = () => {
    setWants(w => Array.from(new Set([...w, WANTS[1], ...(joiners > 0 ? [WANTS[2]] : [])])));
    setForm(f => ({ ...f, employees: people <= 20 ? TEAM[0] : people <= 50 ? TEAM[1] : people <= 100 ? TEAM[2] : people <= 300 ? TEAM[3] : TEAM[4], message: `Калкулатор: ${gifts} подаръка годишно × ${eur(level)} = ${eur(gifts * level)} без ДДС.` }));
    toForm();
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wants.length) { setError('Моля, изберете поне едно от предложенията.'); return; }
    setError(''); setState('sending');
    const r = await submitInquiry({ source: 'Кутия за офиса', ...form, product: wants.join(', '), occasion: 'месечен план', occasionSlug: 'kutia-za-ofisa', confirm: true });
    if (!r.ok) { setState('idle'); setError(r.error || ''); return; }
    track('generate_lead', { lead_source: 'Кутия за офиса', quantity_range: form.employees });
    setState('sent');
  };

  return (
    <main className="pt-32">
      <section className="section-padding bg-offwhite">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-20 items-center">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <Breadcrumbs items={[{ label: 'Кутия за офиса' }]} />
            <h1 className="text-4xl md:text-6xl mb-8">Кутия за офиса, доставена всеки месец</h1>
            <p className="text-xl text-charcoal font-light leading-relaxed mb-10">Кафе, чай, нещо сладко и български вкусове за целия екип. Уговаряме се веднъж, а ние подбираме, опаковаме и доставяме всеки месец.</p>
            <button type="button" onClick={toForm} className="btn-premium bg-navy text-white hover:bg-copper">Поискайте месечен план</button>
          </motion.div>
          <div className="aspect-[4/3] overflow-hidden shadow-xl">
            <img src="/images/event-zavarshen-proekt.jpg" alt="Примерна кутия за офиса с кафе, чаша и сладки" className="w-full h-full object-cover" fetchPriority="high" />
          </div>
        </div>
      </section>

      <section className="section-padding bg-white">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-4xl md:text-5xl mb-4">Какво може да има вътре</h2>
          <p className="text-charcoal font-light mb-12">Примерно съдържание. Точните продукти избираме заедно с вас.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
            {CONTENTS.map(c => (
              <div key={c.title} className="border-t border-navy/10 pt-8">
                <c.icon size={28} className="text-copper mb-5" />
                <h3 className="text-2xl font-serif text-navy mb-3">{c.title}</h3>
                <p className="text-charcoal font-light">{c.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section-padding bg-navy text-white">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-4xl md:text-5xl mb-12">Как работи</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
            {STEPS.map((s, i) => (
              <div key={s.title}>
                <h3 className="text-2xl font-serif mb-3">{i + 1}. {s.title}</h3>
                <p className="text-white/70 font-light">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section-padding bg-white">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-4xl md:text-5xl mb-6">Подаръци за хората в екипа, през цялата година</h2>
          <p className="text-lg text-charcoal font-light mb-12 max-w-3xl">Към кутията за офиса можете да добавите и подаръци за личните поводи. Вие ни давате датите, ние подготвяме и изпращаме.</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-10 mb-16">
            {OCCASIONS.map(o => (
              <div key={o.title} className="flex gap-5">
                <o.icon size={26} className="text-copper shrink-0 mt-1" />
                <div><h3 className="text-xl font-serif text-navy mb-2">{o.title}</h3><p className="text-charcoal font-light">{o.text}</p></div>
              </div>
            ))}
          </div>

          <div className="bg-offwhite p-6 md:p-10">
            <h3 className="text-3xl font-serif text-navy mb-8">Изчислете годишния бюджет</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8" role="radiogroup" aria-label="Цена на подарък">
              {LEVELS.map(l => (
                <button key={l.price} type="button" role="radio" aria-checked={level === l.price} onClick={() => setLevel(l.price)} className={`text-left p-6 bg-white border-2 transition-colors ${level === l.price ? 'border-copper' : 'border-transparent hover:border-navy/20'}`}>
                  <span className="block text-3xl font-serif text-navy">{l.price} € <span className="text-xs font-sans text-charcoal">без ДДС</span></span>
                  <span className="block font-medium text-navy mt-3 mb-1">{l.name}</span>
                  <span className="block text-sm text-charcoal font-light">{l.text}</span>
                </button>
              ))}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
              <label className="block"><span className={label + ' mb-2'}>Брой служители</span><input type="number" min={0} className="w-full bg-white border border-navy/10 px-4 py-3 outline-none focus:border-copper" value={people} onChange={e => setPeople(parseInt(e.target.value) || 0)} /></label>
              <label className="block"><span className={label + ' mb-2'}>Нови служители на година</span><input type="number" min={0} className="w-full bg-white border border-navy/10 px-4 py-3 outline-none focus:border-copper" value={joiners} onChange={e => setJoiners(parseInt(e.target.value) || 0)} /></label>
            </div>
            <div className="flex flex-wrap items-end justify-between gap-6 border-t border-navy/10 pt-8">
              <div aria-live="polite">
                <p className="text-charcoal font-light mb-1">{gifts} подаръка годишно</p>
                <p className="text-3xl font-serif text-navy">{eur(gifts * level)} <span className="text-xs font-sans text-charcoal">без ДДС на година</span></p>
              </div>
              <button type="button" onClick={useCalc} className="btn-premium border border-navy text-navy hover:bg-navy hover:text-white">Добавете към плана</button>
            </div>
            <p className="text-xs text-charcoal/70 mt-6">Ориентировъчно, по един подарък за рожден ден и за нов служител. Не включва кутията за офиса и доставката.</p>
          </div>
        </div>
      </section>

      <section id="plan" className="section-padding bg-offwhite scroll-mt-20">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-serif text-navy mb-4">Поискайте месечен план</h2>
          <p className="text-charcoal font-light mb-10">Отговаряме с конкретно предложение до 1 работен ден.</p>
          {state === 'sent' ? (
            <div className="text-center py-10" role="status">
              <div className="w-16 h-16 bg-copper text-white rounded-full flex items-center justify-center mx-auto mb-6"><Send size={26} /></div>
              <p className="text-2xl font-serif text-navy mb-3">Благодарим, {form.name}! Получихме запитването ви.</p>
              <p className="text-charcoal font-light">Ако е спешно: <a className="text-copper" href={`tel:${settings.phone.replace(/\s/g, '')}`}>{settings.phone}</a></p>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-6">
              <input type="text" value={form.website} onChange={set('website')} tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" name="website" />
              <fieldset>
                <legend className={label + ' mb-3'}>Какво ви интересува *</legend>
                <div className="flex flex-wrap gap-x-6 gap-y-3">
                  {WANTS.map(w => <label key={w} className="flex items-center gap-2 text-charcoal"><input type="checkbox" className="accent-copper" checked={wants.includes(w)} onChange={() => setWants(l => l.includes(w) ? l.filter(x => x !== w) : [...l, w])} /> {w}</label>)}
                </div>
              </fieldset>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <label className="block"><span className={label}>Име *</span><input required className={input} value={form.name} onChange={set('name')} autoComplete="name" /></label>
                <label className="block"><span className={label}>Фирма *</span><input required className={input} value={form.company} onChange={set('company')} autoComplete="organization" /></label>
                <label className="block"><span className={label}>Служебен имейл *</span><input required type="email" className={input} value={form.email} onChange={set('email')} autoComplete="email" /></label>
                <label className="block"><span className={label}>Телефон</span><input type="tel" className={input} value={form.phone} onChange={set('phone')} autoComplete="tel" /></label>
                <label className="block md:col-span-2"><span className={label}>Хора в офиса *</span>
                  <select required className={input} value={form.employees} onChange={set('employees')}><option value="" disabled>— изберете —</option>{TEAM.map(t => <option key={t}>{t}</option>)}</select>
                </label>
              </div>
              <label className="block"><span className={label}>Месечен бюджет, предпочитания, алергии</span><textarea rows={3} className={input + ' resize-none'} value={form.message} onChange={set('message')} /></label>
              <label className="flex gap-3 items-start text-sm text-charcoal font-light"><input type="checkbox" className="mt-1 accent-copper" checked={form.consent} onChange={e => setForm(f => ({ ...f, consent: e.target.checked }))} /><span><ConsentText /></span></label>
              {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
              <button type="submit" disabled={state === 'sending'} className="btn-premium w-full bg-navy text-white hover:bg-copper disabled:opacity-60">{state === 'sending' ? 'Изпращане…' : 'Поискайте месечен план'}</button>
            </form>
          )}
        </div>
      </section>

      <section className="section-padding bg-white">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-4xl md:text-5xl mb-10">Често задавани въпроси</h2>
          <div className="divide-y divide-navy/10 border-y border-navy/10">
            {FAQS.map((f, i) => (
              <div key={f.question}>
                <button type="button" onClick={() => setOpenFaq(openFaq === i ? null : i)} className="w-full flex justify-between items-center gap-6 py-6 text-left" aria-expanded={openFaq === i}>
                  <span className="text-lg font-serif text-navy">{f.question}</span>
                  <ChevronDown size={20} className={`shrink-0 text-copper transition-transform ${openFaq === i ? 'rotate-180' : ''}`} />
                </button>
                {openFaq === i && <p className="pb-6 text-charcoal font-light leading-relaxed">{f.answer}</p>}
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
};

export default OfficeBox;
