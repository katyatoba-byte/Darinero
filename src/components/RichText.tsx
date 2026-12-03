import React from 'react';

// Plain text from the admin: blank line = new paragraph, lines starting with "- " = bullet list.
export function RichText({ text, className = '' }: { text?: string; className?: string }) {
  const blocks = (text || '').split(/\n\s*\n/).map(b => b.trim()).filter(Boolean);
  return (
    <>
      {blocks.map((b, i) => {
        const lines = b.split('\n').map(l => l.trim()).filter(Boolean);
        if (lines.every(l => l.startsWith('- '))) {
          return (
            <ul key={i} className={`list-disc pl-6 space-y-2 mb-5 ${className}`}>
              {lines.map((l, j) => <li key={j}>{l.slice(2)}</li>)}
            </ul>
          );
        }
        return <p key={i} className={`mb-5 ${className}`}>{lines.join(' ')}</p>;
      })}
    </>
  );
}

// Rows written as "Колона 1 | Колона 2 | ..."; the first row is the header.
export function SimpleTable({ rows }: { rows?: string[] }) {
  const data = (rows || []).map(r => r.split('|').map(c => c.trim())).filter(r => r.some(Boolean));
  if (data.length < 2) return null;
  const [head, ...body] = data;
  return (
    <div className="overflow-x-auto my-8">
      <table className="w-full text-left border border-navy/10">
        <thead className="bg-navy text-white">
          <tr>{head.map((c, i) => <th key={i} className="px-4 py-3 text-sm font-semibold">{c}</th>)}</tr>
        </thead>
        <tbody>
          {body.map((r, i) => (
            <tr key={i} className={i % 2 ? 'bg-offwhite' : 'bg-white'}>
              {r.map((c, j) => <td key={j} className="px-4 py-3 text-charcoal border-t border-navy/5">{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
