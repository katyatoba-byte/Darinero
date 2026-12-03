import React from 'react';
import { Link } from 'react-router-dom';

export type Crumb = { label: string; to?: string };

// Visible breadcrumb trail. Mirrors the BreadcrumbList JSON-LD rendered by the server.
export default function Breadcrumbs({ items, className = '' }: { items: Crumb[]; className?: string }) {
  const all: Crumb[] = [{ label: 'Начало', to: '/' }, ...items.filter((c) => c && c.label)];
  return (
    <nav aria-label="Breadcrumb" className={`text-xs uppercase tracking-widest font-bold mb-6 ${className}`}>
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {all.map((c, i) => {
          const last = i === all.length - 1;
          return (
            <li key={i} className="flex items-center gap-2">
              {i > 0 && <span aria-hidden="true" className="text-charcoal/40">›</span>}
              {c.to && !last ? (
                <Link to={c.to} className="text-copper hover:text-navy transition-colors">{c.label}</Link>
              ) : (
                <span aria-current={last ? 'page' : undefined} className="text-charcoal/60">{c.label}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
