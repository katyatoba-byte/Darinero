import { Link } from 'react-router-dom';
import { useContent } from '../content';

// "Полезно четиво" – articles that list this theme page under "Свързани тематични страници" in the admin.
export default function RelatedReading({ theme }: { theme: string }) {
  const { resources } = useContent();
  const list = (resources || []).filter(r => r.id && !r.hidden && (r.relatedThemes || []).some(t => t.trim() === theme)).slice(0, 2);
  if (!list.length) return null;
  return (
    <section className="section-padding bg-white">
      <div className="max-w-7xl mx-auto">
        <h2 className="text-3xl md:text-4xl mb-10">Полезно четиво</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {list.map(r => (
            <Link key={r.id} to={'/resursi/' + r.id} className="group bg-offwhite p-8 border border-navy/5 hover:border-copper transition-colors flex flex-col">
              <h3 className="text-2xl font-serif text-navy mb-4 group-hover:text-copper transition-colors">{r.title}</h3>
              {r.answer && <p className="text-charcoal font-light leading-relaxed line-clamp-3">{r.answer}</p>}
              <span className="inline-block mt-6 text-copper font-bold uppercase text-xs tracking-widest">Прочетете →</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
