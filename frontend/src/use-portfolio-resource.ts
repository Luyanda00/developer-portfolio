import { useEffect, useState } from 'react';
import { api, ApiError } from './project-api';
import type { Project, ProjectCard } from './project-api';
import { isStaticSite, pageLink } from './site-path';

type Resource<T> = { data?: T; error?: string; missing?: boolean };

let snapshot: Promise<Project[]> | undefined;

function loadSnapshot() {
  snapshot ??= api<Project[]>(pageLink('projects.json'));
  return snapshot;
}

const selectCards = (projects: Project[]): ProjectCard[] => projects.map((project) => ({
  slug: project.slug,
  title: project.title,
  summary: project.summary,
  category: project.category,
  cover: project.images[0] ?? null,
}));

const selectProject = (projects: Project[], slug = '') => projects.find((project) => project.slug === slug);

function usePortfolioResource<T>(
  path: string,
  select: (projects: Project[], slug?: string) => T | undefined,
  slug?: string,
) {
  const [resource, setResource] = useState<Resource<T>>({});

  useEffect(() => {
    const controller = new AbortController();
    const request = isStaticSite
      ? loadSnapshot().then((projects) => select(projects, slug))
      : api<T>(path, { signal: controller.signal });

    request.then(
      (data) => {
        if (!controller.signal.aborted) setResource(data === undefined ? { missing: true } : { data });
      },
      (error) => {
        if (!controller.signal.aborted) {
          setResource({
            error: isStaticSite
              ? 'Project content could not load. Please refresh and try again.'
              : 'Project content is unavailable. Check that the portfolio backend is running, then refresh.',
            missing: !isStaticSite && error instanceof ApiError && error.status === 404,
          });
        }
      },
    );
    return () => controller.abort();
  }, [path, select, slug]);

  return resource;
}

export const useProjectCards = (includeContent = false) =>
  usePortfolioResource(includeContent ? '/api/projects?include_content=true' : '/api/projects', selectCards);

export const useProject = (slug: string) =>
  usePortfolioResource(`/api/projects/${encodeURIComponent(slug)}`, selectProject, slug);
