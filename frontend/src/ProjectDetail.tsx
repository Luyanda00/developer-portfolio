import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Expand, X } from 'lucide-react';
import { Action, PageIntro, Stack } from './project-components';
import { imageUrl, projectUrl } from './project-api';
import { pageLink } from './site-path';
import type { Project, ProjectCard, ProjectImage } from './project-api';

export function ProjectDetail({ project, next, preview = false }: {
  project: Project;
  next?: ProjectCard;
  preview?: boolean;
}) {
  const [activeImage, setActiveImage] = useState<ProjectImage | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [cover, supporting, ...gallery] = project.images;

  useEffect(() => {
    if (activeImage && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [activeImage]);

  function renderShot(image: ProjectImage, className = '', hero = false) {
    return (
      <figure className={`case-shot ${className}`} key={image.id}>
        <button type="button" aria-label={`Enlarge ${image.title}`} onClick={() => setActiveImage(image)}>
          <img src={imageUrl(image, preview)} alt={image.alt} loading={hero ? 'eager' : 'lazy'} />
          <span className="expand-icon"><Expand size={18} aria-hidden="true" /></span>
        </button>
        <figcaption><strong>{image.title}</strong>{image.caption}</figcaption>
      </figure>
    );
  }

  return (
    <article className={preview ? 'case-page editor-case-preview' : 'wrap page-section case-page'}>
      {!preview && <a className="back-link" href={pageLink('portfolio/')}><ArrowLeft size={17} aria-hidden="true" /> All projects</a>}
      <PageIntro label={project.category || 'Case study'} title={project.title || 'Untitled project'}>
        {project.summary && <p>{project.summary}</p>}
      </PageIntro>
      {project.stack.length > 0 && <Stack items={project.stack} />}
      {cover && renderShot(cover, 'lead-shot', true)}
      <div className="case-layout">
        <div className="case-text">
          {(project.headline || project.problem) && (
            <section><h2>{project.headline || 'The problem'}</h2>{project.problem && <p>{project.problem}</p>}</section>
          )}
          {project.implementation && <section><h2>What I built</h2><p>{project.implementation}</p></section>}
        </div>
        {supporting && renderShot(supporting, project.slug === 'tcp-protectors' ? 'mobile-shot' : '')}
      </div>
      {(project.decision || project.verification) && (
        <div className="case-notes">
          {project.decision && <section><h2>Technical decision</h2><p>{project.decision}</p></section>}
          {project.verification && <section><h2>How I verified it</h2><p>{project.verification}</p></section>}
        </div>
      )}
      {gallery.length > 0 && <div className="case-gallery">{gallery.map((image) => renderShot(image))}</div>}
      {next && <div className="page-action"><Action href={projectUrl(next.slug)}>{next.title}</Action></div>}
      <dialog ref={dialog} className="image-dialog" aria-label={activeImage?.title ?? 'Screenshot viewer'}
        onClose={() => setActiveImage(null)}
        onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
        {activeImage && (
          <div className="dialog-inner">
            <div className="dialog-header"><strong>{activeImage.title}</strong><button type="button" aria-label="Close image"
              onClick={() => dialog.current?.close()}><X size={21} /></button></div>
            <img src={imageUrl(activeImage, preview)} alt={activeImage.alt} />
            <p>{activeImage.caption}</p>
          </div>
        )}
      </dialog>
    </article>
  );
}
