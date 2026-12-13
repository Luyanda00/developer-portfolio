import { isStaticSite, pageLink } from './site-path';

export interface ProjectImage {
  id: string;
  title: string;
  alt: string;
  caption: string;
  file?: string;
}

export interface ProjectContent {
  title: string;
  summary: string;
  category: string;
  headline: string;
  problem: string;
  implementation: string;
  decision: string;
  verification: string;
  stack: string[];
  images: ProjectImage[];
  sort_order: number;
}

export interface Project extends ProjectContent {
  slug: string;
}

export interface ProjectCard {
  slug: string;
  title: string;
  summary: string;
  category: string | null;
  cover: ProjectImage | null;
}

export interface EditorProject extends Project {
  id: number;
  published: boolean;
  has_draft: boolean;
  revision: number;
}

export class ApiError extends Error {
  constructor(public status: number, description: string) {
    super(description);
  }
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');
  if (options.method && options.method !== 'GET') {
    headers.set('X-Portfolio-Editor', '1');
    if (typeof options.body === 'string') headers.set('Content-Type', 'application/json');
  }
  const response = await fetch(path, { ...options, headers, cache: 'no-store' });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const detail = body?.detail;
    const message = Array.isArray(detail)
      ? detail.map(({ loc, msg }) => `${loc.slice(1).join(' · ')}: ${msg}`).join(' ')
      : typeof detail === 'string' ? detail : 'The portfolio server could not complete the request.';
    throw new ApiError(response.status, message);
  }
  return response.json() as Promise<T>;
}

export const projectUrl = (slug: string) => pageLink(`portfolio/${encodeURIComponent(slug)}/`);
export const imageUrl = (image: ProjectImage, preview = false) =>
  isStaticSite && image.file
    ? pageLink(`project-images/${encodeURIComponent(image.file)}`)
    : `${preview ? '/api/editor/images/' : '/api/project-images/'}${image.id}`;
