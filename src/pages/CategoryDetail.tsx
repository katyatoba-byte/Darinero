import React, { useEffect } from 'react';
import { track } from '../analytics';
import { useParams, Link } from 'react-router-dom';
import Breadcrumbs from '../components/Breadcrumbs';
import { motion } from 'motion/react';
import { useContent } from '../content';
import RelatedCases from '../components/RelatedCases';

// Photos of our own orders, shown on the page for employee gifts. Each one leads to its project or product.
const EMPLOYEE_PHOTOS = [
  { title: 'Вино, шоколад и дъска с гравирано лого', alt: 'Подаръчна кутия за служители с вино, шоколад и дървена дъска', img: '/api/img.php?f=1586dd5d0efb97430ff18291.jpg', to: '/case-study/industrialna-kompania-koleda-935-komplekta' },
  { title: 'Занаятчийски бонбони с лого', alt: 'Занаятчийски бонбони с персонализиран таг и синя панделка', img: '/api/img.php?f=ec023bafca9d31c26a794975.jpg', to: '/case-study/zanayatchiyski-bonboni-koledno-parti' },
  { title: 'Комплект за 15 септември', alt: 'Подаръчен комплект за 15 септември за деца на служители', img: '/images/case-studies/na-dobar-chas-komplekt.jpg', to: '/case-study/komplekti-15-septemvri-75-deca' },
  { title: 'Вино, шоколад и играчка с лого', alt: 'Коледен комплект с вино, шоколад и дървена играчка с лого', img: '/api/img.php?f=035d7eee51d947e720102754.jpg', to: '/case-study/450-korporativni-koledni-podaraka' },
  { title: 'Гравирани дървени играчки', alt: 'Гравирани дървени играчки със златиста панделка', img: '/api/img.php?f=45a1af3cf24150bd4913d184.jpg', to: '/case-study/450-korporativni-koledni-podaraka' },
  { title: 'Бонбони с персонализиран таг', alt: 'Занаятчийски бонбони с персонализиран таг и панделка', img: '/api/img.php?f=c7716f316a0a600cdd2097c3.jpg', to: '/product/zanayatchiyski-bonboni-personaliziran-tag' },
];

const CategoryDetail = () => {
  const { categories: CATEGORIES, products: PRODUCTS } = useContent();
  const { id } = useParams();
  const category = CATEGORIES.find(c => c.id === id);
  useEffect(() => { if (category) track('view_item_list', { item_list_id: category.id, item_list_name: category.title }); }, [category?.id]);
  const allProducts = PRODUCTS.filter(p => p.categoryId === id);
  const mainProducts = allProducts.filter(p => !p.isReadyProposal);
  const readyProposals = allProducts.filter(p => p.isReadyProposal);

  if (!category) return <div>Category not found</div>;

  return (
    <main className="pt-32">
      <section className="section-padding bg-offwhite">
        <div className="max-w-7xl mx-auto">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-3xl mb-24"
          >
            <Breadcrumbs items={[{ label: 'Каталог', to: '/categories' }, { label: category.title }]} />
            <h1 className="text-5xl md:text-7xl mb-8">{category.title}</h1>
            <p className="text-xl text-charcoal font-light leading-relaxed">
              {category.description}
            </p>
            {(category as any).longDescription && (
              <div className="mt-8 space-y-4 text-lg text-charcoal font-light leading-relaxed max-w-3xl">
                {String((category as any).longDescription).split(/\n\s*\n/).map((t: string, i: number) => <p key={i}>{t.trim()}</p>)}
              </div>
            )}
          </motion.div>

          {category.id === 'christmas-employees' && (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="mb-24"
            >
              <div className="flex items-center gap-4 mb-12">
                <h2 className="text-xs font-bold uppercase tracking-[0.3em] text-copper">Подаръци, които сме изработили</h2>
                <div className="h-[1px] flex-1 bg-navy/10"></div>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4 md:gap-8">
                {EMPLOYEE_PHOTOS.map(item => (
                  <Link key={item.img} to={item.to} className="group overflow-hidden bg-white border border-navy/5 shadow-sm">
                    <div className="aspect-[4/3] overflow-hidden">
                      <img
                        src={item.img}
                        alt={item.alt}
                        loading="lazy"
                        className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-105"
                      />
                    </div>
                    <div className="p-4 md:p-6 text-center">
                      <h3 className="font-serif text-base md:text-lg text-navy group-hover:text-copper transition-colors">{item.title}</h3>
                    </div>
                  </Link>
                ))}
              </div>
            </motion.div>
          )}

          {mainProducts.length > 0 && (
            <div className="mb-24">
              <div className="flex items-center gap-4 mb-12">
                <h2 className="text-xs font-bold uppercase tracking-[0.3em] text-copper">Основни решения</h2>
                <div className="h-[1px] flex-1 bg-navy/10"></div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                {mainProducts.map((product, idx) => (
                  <motion.div 
                    key={product.id}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: idx * 0.1 }}
                    className="group bg-white border border-navy/5 overflow-hidden shadow-sm hover:shadow-md transition-all"
                  >
                    <Link to={`/product/${product.id}`} className="block aspect-[16/9] overflow-hidden relative">
                      <img 
                        src={product.images[0]} 
                        alt={product.title} 
                        className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-110"
                        referrerPolicy="no-referrer"
                      />
                      {product.isReadyProposal && (
                        <div className="absolute top-4 right-4 bg-copper text-white px-4 py-1 text-[10px] font-bold uppercase tracking-widest shadow-lg">
                          Готово предложение
                        </div>
                      )}
                    </Link>
                    <div className="p-10">
                      <div className="flex justify-between items-start mb-4">
                        <Link to={`/product/${product.id}`} className="flex-1">
                          <h2 className="text-3xl font-serif text-navy leading-tight hover:text-copper transition-colors">{product.title}</h2>
                        </Link>
                        <span className="text-copper font-bold text-sm tracking-widest uppercase whitespace-nowrap ml-4">{product.budget}</span>
                      </div>
                      <p className="text-charcoal font-light mb-8 leading-relaxed line-clamp-3">
                        {product.positioning}
                      </p>
                      <div className="grid grid-cols-2 gap-4 mb-10 text-xs uppercase tracking-widest font-bold text-navy/60">
                        <div className="flex flex-col gap-1">
                          <span className="text-[10px] text-copper/60">Мин. количество</span>
                          <span>{product.minQuantity}</span>
                        </div>
                        <div className="flex flex-col gap-1">
                          <span className="text-[10px] text-copper/60">Срок за изработка</span>
                          <span>{product.leadTime}</span>
                        </div>
                      </div>
                      <Link 
                        to={`/product/${product.id}`} 
                        className="btn-premium bg-navy text-white hover:bg-copper w-full text-center"
                      >
                        Виж детайли и персонализирай
                      </Link>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          )}

          {readyProposals.length > 0 && (
            <div className="mb-24">
              <div className="flex items-center gap-4 mb-12">
                <h2 className="text-xs font-bold uppercase tracking-[0.3em] text-copper">Готови предложения</h2>
                <div className="h-[1px] flex-1 bg-navy/10"></div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                {readyProposals.map((product, idx) => (
                  <motion.div 
                    key={product.id}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: idx * 0.1 }}
                    className="group bg-white border border-navy/5 overflow-hidden shadow-sm hover:shadow-md transition-all"
                  >
                    <Link to={`/product/${product.id}`} className="block aspect-[16/9] overflow-hidden relative">
                      <img 
                        src={product.images[0]} 
                        alt={product.title} 
                        className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-110"
                        referrerPolicy="no-referrer"
                      />
                      {product.isReadyProposal && (
                        <div className="absolute top-4 right-4 bg-copper text-white px-4 py-1 text-[10px] font-bold uppercase tracking-widest shadow-lg">
                          Готово предложение
                        </div>
                      )}
                    </Link>
                    <div className="p-10">
                      <div className="flex justify-between items-start mb-4">
                        <Link to={`/product/${product.id}`} className="flex-1">
                          <h2 className="text-3xl font-serif text-navy leading-tight hover:text-copper transition-colors">{product.title}</h2>
                        </Link>
                        <span className="text-copper font-bold text-sm tracking-widest uppercase whitespace-nowrap ml-4">{product.budget}</span>
                      </div>
                      <p className="text-charcoal font-light mb-8 leading-relaxed line-clamp-3">
                        {product.positioning}
                      </p>
                      <div className="grid grid-cols-2 gap-4 mb-10 text-xs uppercase tracking-widest font-bold text-navy/60">
                        <div className="flex flex-col gap-1">
                          <span className="text-[10px] text-copper/60">Мин. количество</span>
                          <span>{product.minQuantity}</span>
                        </div>
                        <div className="flex flex-col gap-1">
                          <span className="text-[10px] text-copper/60">Срок за изработка</span>
                          <span>{product.leadTime}</span>
                        </div>
                      </div>
                      <Link 
                        to={`/product/${product.id}`} 
                        className="btn-premium bg-navy text-white hover:bg-copper w-full text-center"
                      >
                        Виж детайли и персонализирай
                      </Link>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          )}

          {allProducts.length === 0 && (
            <div className="text-center py-24 bg-white border border-navy/5">
              <p className="text-xl text-charcoal font-light">В момента няма продукти в тази категория. Моля, свържете се с нас за индивидуална оферта.</p>
              <Link to="/contact" className="btn-premium bg-copper text-white mt-8 inline-block">Свържете се с нас</Link>
            </div>
          )}
        </div>
      </section>
      <RelatedCases ids={category.relatedCaseStudies} />
    </main>
  );
};

export default CategoryDetail;
