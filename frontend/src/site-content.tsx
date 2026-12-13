import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import defaults from './site-defaults.json';
import { api } from './project-api';
import { isStaticSite, pageLink } from './site-path';

export interface Portrait { portrait: string | null; portraitAlt: string }
export interface Achievement { title: string; label: string; description: string; tags: string[]; link: string }
export interface Qualification extends Achievement { institution: string; modules: string[] }
export interface SiteContent {
  home: Portrait & { availability: string; role: string; specialty: string; footerRole: string };
  about: Portrait & { bio: string; skills: string[] };
  qualifications: { entries: Qualification[] };
  achievements: { entries: Achievement[] };
  contact: Portrait & { intro: string; email: string; phone: string; dial: string; github: string; linkedin: string };
}
export type SectionKey = keyof SiteContent;
export const sectionLabels: Record<SectionKey, string> = {
  home: 'Home', about: 'About', qualifications: 'Qualifications', achievements: 'Achievements', contact: 'Contact',
};

const initial = defaults satisfies SiteContent;
const SiteContext = createContext<SiteContent>(initial);
export const useSiteContent = () => useContext(SiteContext);

export function SiteContentProvider({ children }: { children: ReactNode }) {
  const [content, setContent] = useState<SiteContent>(initial);
  useEffect(() => {
    const controller = new AbortController();
    api<SiteContent>(isStaticSite ? pageLink('site.json') : '/api/site', { signal: controller.signal })
      .then(setContent).catch(() => { /* The built-in public content remains available. */ });
    return () => controller.abort();
  }, []);
  return <SiteContext.Provider value={content}>{children}</SiteContext.Provider>;
}

export function portraitUrl(id: string | null, fallback: string, preview = false) {
  if (!id) return fallback;
  if (preview) return `/api/editor/images/${encodeURIComponent(id)}`;
  return isStaticSite ? pageLink(`project-images/${encodeURIComponent(id)}`) : `/api/project-images/${encodeURIComponent(id)}`;
}
