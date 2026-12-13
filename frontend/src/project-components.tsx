import type { ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';

export function Action({ href, children }: { href: string; children: ReactNode }) {
  return <a className="action" href={href}>{children}<span><ArrowRight size={17} aria-hidden="true" /></span></a>;
}

export function Stack({ items }: { items: string[] }) {
  return <ul className="tags" aria-label="Technologies">{items.map((item) => <li key={item}>{item}</li>)}</ul>;
}

export function PageIntro({ label, title, children }: { label: string; title: string; children?: ReactNode }) {
  return (
    <div className="page-intro">
      <p className="eyebrow">{label}</p>
      <h1 className="display">{title}</h1>
      {children && <div className="intro-copy">{children}</div>}
    </div>
  );
}

