import React, { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import { Mail, Phone, MapPin } from 'lucide-react';
import { useContent } from '../content';
import { OfferForm, OfferContext, quantityBucket, budgetBucket } from '../components/LeadForms';
import BudgetCalculator from '../components/BudgetCalculator';

const Contact = () => {
  const { settings, products } = useContent();
  const { search, hash } = useLocation();
  // Context passed in the address, e.g. from the calculator: ?podarak=<product id>&kolichestvo=100&budzhet=25&povod=Коледа
  const fromUrl = useMemo<OfferContext>(() => {
    const q = new URLSearchParams(search);
    const p = products.find(x => x.id === q.get('podarak'));
    const qty = parseInt(q.get('kolichestvo') || '') || 0;
    const budget = parseFloat(q.get('budzhet') || '') || 0;
    return {
      source: 'Страница Контакт',
      product: p?.title || '',
      quantity: quantityBucket(qty),
      budget: budgetBucket(budget),
      occasion: q.get('povod') || '',
      message: qty && budget ? `Калкулатор: ${qty} бр. × ${budget} € без ДДС.` : '',
    };
  }, [search, products]);
  const [ctx, setCtx] = useState<OfferContext>(fromUrl);
  useEffect(() => setCtx(fromUrl), [fromUrl]);
  useEffect(() => {
    if (hash === '#oferta') setTimeout(() => document.getElementById('oferta')?.scrollIntoView({ behavior: 'smooth' }), 300);
  }, [hash]);
  const applyCalc = (c: OfferContext) => {
    setCtx({ ...c, source: 'Страница Контакт (калкулатор)' });
    document.getElementById('oferta')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <main className="pt-32">
      <section className="section-padding bg-white">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-24">
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <span className="text-copper uppercase tracking-[0.3em] text-xs font-bold mb-6 block">Контакт</span>
              <h1 className="text-5xl md:text-7xl mb-8">Запитване за корпоративни подаръци</h1>
              <p className="text-xl text-charcoal font-light leading-relaxed mb-12">
                Разкажете ни за вашия проект – ще ви изпратим персонална оферта до 1 работен ден. Ако искате първо да прецените бюджета, използвайте калкулатора по-долу.
              </p>

              <div className="space-y-8">
                <div className="flex items-center gap-6">
                  <div className="w-12 h-12 bg-offwhite flex items-center justify-center rounded-full text-copper">
                    <Mail size={20} />
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-widest font-bold text-navy/40 mb-1">Имейл</p>
                    <a href={`mailto:${settings.email}`} className="text-lg hover:text-copper">{settings.email}</a>
                  </div>
                </div>
                <div className="flex items-center gap-6">
                  <div className="w-12 h-12 bg-offwhite flex items-center justify-center rounded-full text-copper">
                    <Phone size={20} />
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-widest font-bold text-navy/40 mb-1">Телефон</p>
                    <a href={`tel:${settings.phone.replace(/\s/g, '')}`} className="text-lg hover:text-copper">{settings.phone}</a>
                  </div>
                </div>
                <div className="flex items-center gap-6">
                  <div className="w-12 h-12 bg-offwhite flex items-center justify-center rounded-full text-copper">
                    <MapPin size={20} />
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-widest font-bold text-navy/40 mb-1">Адрес</p>
                    <p className="text-lg">{settings.address}</p>
                  </div>
                </div>
              </div>
            </motion.div>

            <div id="oferta" className="bg-offwhite p-8 md:p-12 rounded-sm shadow-sm scroll-mt-28">
              <h2 className="text-3xl font-serif text-navy mb-2">Получете персонална оферта</h2>
              <p className="text-charcoal font-light mb-8">Разкажете ни за вашия проект.</p>
              <OfferForm context={ctx} />
            </div>
          </div>
        </div>
      </section>
      <section className="section-padding bg-white pt-0">
        <div className="max-w-3xl mx-auto">
          <BudgetCalculator onApply={applyCalc} />
        </div>
      </section>
    </main>
  );
};

export default Contact;
