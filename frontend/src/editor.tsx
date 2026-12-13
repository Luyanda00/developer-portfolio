import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ArrowUpRight, Award, CircleCheck, Eye, EyeOff, FilePenLine, FolderOpen, GraduationCap, House, ImagePlus, LayoutDashboard, LockKeyhole, LogOut, Mail, Menu, Plus, Save, Trash2, Upload, UserRound, X } from 'lucide-react';
import '@fontsource/anton/latin-400.css';
import '@fontsource/poppins/latin-400.css';
import '@fontsource/poppins/latin-600.css';
import '@fontsource/poppins/latin-700.css';
import './styles.css';
import './editor.css';
import { ProjectDetail } from './ProjectDetail';
import { api, ApiError, imageUrl, projectUrl } from './project-api';
import type { EditorProject, ProjectImage } from './project-api';
import { SectionEditor } from './SectionEditor';
import { sectionLabels } from './site-content';
import type { SectionKey } from './site-content';
import loginPortrait from './assets/contact-portrait.webp';
import favicon from './assets/favicon.png';

type Workspace = 'overview' | 'projects' | SectionKey;
const pageNav = [
  ['home', House], ['about', UserRound], ['qualifications', GraduationCap],
  ['achievements', Award], ['contact', Mail],
] as const;
const workspaceLabels = { overview: 'Overview', projects: 'Projects', ...sectionLabels };

function EditorBrand() {
  return <a className="studio-brand" href="/" aria-label="Luyanda Nkosi home">
    <img src={favicon} alt="" width="36" height="36" />
    <span><strong>Luyanda Nkosi</strong><small>Portfolio workspace</small></span>
  </a>;
}

function Login({ loading, busy, error, signIn }: {
  loading: boolean; busy: boolean; error: string;
  signIn: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const [show, setShow] = useState(false);
  return <main className="studio-login">
    <section className="login-art" style={{ backgroundImage: `linear-gradient(155deg, #0d0c0aec 4%, #0d0c0a20 48%, #0d0c0af7 100%), url(${loginPortrait})` }}>
      <EditorBrand />
      <div className="login-art-copy"><p className="eyebrow">Luyanda Nkosi</p><p>Portfolio<br />workspace.</p></div>
    </section>
    <section className="login-main">
      <a className="login-back" href="/"><ArrowLeft size={16} /> Back to portfolio</a>
      <div className="login-content">
        <div className="studio-icon"><LockKeyhole size={22} /></div>
        <h1>Welcome back.</h1>
        <p className="muted">Sign in to edit and publish your portfolio.</p>
        {error && <p className="editor-error" role="alert">{error}</p>}
        {loading ? <p role="status" className="muted">Checking editor session…</p> :
          <form className="editor-panel login-panel" onSubmit={signIn}>
            <label>Username<input name="username" autoComplete="username" defaultValue="editor" required /></label>
            <label>Password<span className="password-box">
              <input type={show ? 'text' : 'password'} name="password" autoComplete="current-password" placeholder="Enter your editor password" required />
              <button type="button" className="editor-button icon ghost" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}>{show ? <EyeOff size={17} /> : <Eye size={17} />}</button>
            </span></label>
            <button type="submit" className="editor-button primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'} <ArrowRight size={17} /></button>
          </form>}
        <p className="login-hint">Use the editor password you chose when starting the backend.</p>
      </div>
    </section>
  </main>;
}

const endpoint = '/api/editor/projects';
const maxImages = 12;
const initialDraft: EditorProject = {
  id: 0, slug: '', title: '', summary: '', category: '', headline: '', problem: '',
  implementation: '', decision: '', verification: '', stack: [], images: [],
  sort_order: 100, revision: 1, has_draft: true, published: false,
};

const sections = [
  ['problem', 'The problem'],
  ['implementation', 'What I built'],
  ['decision', 'Technical decision'],
  ['verification', 'How I verified it'],
] as const;

function statusOf(project: EditorProject) {
  if (!project.published) return 'Unpublished';
  return project.has_draft ? 'Live · draft saved' : 'Live';
}

function slugify(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 100).replace(/-$/, '');
}

function Editor() {
  const [session, setSession] = useState<'loading' | 'signed-out' | 'signed-in'>('loading');
  const [projects, setProjects] = useState<EditorProject[]>([]);
  const [draft, setDraft] = useState<EditorProject | null>(null);
  const [stackText, setStackText] = useState('');
  const [dirty, setDirty] = useState(false);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [workspace, setWorkspace] = useState<Workspace>('overview');
  const drawer = useRef<HTMLDialogElement>(null);

  function navigate(next: Workspace) {
    if (next === workspace) { drawer.current?.close(); return; }
    if (dirty && !window.confirm('Leave this workspace and discard unsaved changes?')) return;
    openDraft(null);
    setError(''); setNotice('');
    setWorkspace(next);
    drawer.current?.close();
    window.scrollTo(0, 0);
  }

  function sidebarLinks() {
    return <nav aria-label="Editor navigation" className="studio-nav">
      <p>Workspace</p>
      <button type="button" disabled={busy} aria-current={workspace === 'overview' ? 'page' : undefined} onClick={() => navigate('overview')}><LayoutDashboard size={18} /> Overview</button>
      <button type="button" disabled={busy} aria-current={workspace === 'projects' ? 'page' : undefined} onClick={() => navigate('projects')}><FolderOpen size={18} /> Projects</button>
      <p>Public pages</p>
      {pageNav.map(([key, Icon]) => <button key={key} type="button" disabled={busy}
        aria-current={workspace === key ? 'page' : undefined} onClick={() => navigate(key)}><Icon size={18} /> {sectionLabels[key]}</button>)}
    </nav>;
  }


  useEffect(() => {
    const controller = new AbortController();
    api('/api/editor/me', { signal: controller.signal })
      .then(() => api<EditorProject[]>(endpoint, { signal: controller.signal }))
      .then((rows) => {
        setProjects(rows);
        setSession('signed-in');
      })
      .catch((problem) => {
        if (controller.signal.aborted) return;
        setSession('signed-out');
        if (!(problem instanceof ApiError && problem.status === 401)) {
          setError(problem instanceof Error ? problem.message : 'Could not open the project editor.');
        }
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!dirty) return;
    function preventLoss(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = '';
    }
    window.addEventListener('beforeunload', preventLoss);
    return () => window.removeEventListener('beforeunload', preventLoss);
  }, [dirty]);

  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await task();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Something went wrong.');
      if (problem instanceof ApiError && problem.status === 401 && session === 'signed-in') {
        setError('The editor session expired. Reload to sign in again. Copy any unsaved edits first.');
      }
    } finally {
      setBusy(false);
    }
  }

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await run(async () => {
      await api('/api/editor/session', {
        method: 'POST', body: JSON.stringify({ username: form.get('username'), password: form.get('password') }),
      });
      setProjects(await api<EditorProject[]>(endpoint));
      setSession('signed-in');
    });
  }

  function openDraft(project: EditorProject | null) {
    setDraft(project);
    setStackText(project?.stack.join(', ') ?? '');
    setDirty(false);
    setPreview(false);
  }

  async function chooseProject(project: EditorProject) {
    if (dirty && !window.confirm('Leave this project and discard unsaved edits?')) return;
    if (!project.id) {
      setError('');
      setNotice('');
      openDraft(project);
      return;
    }
    await run(async () => {
      const rows = await api<EditorProject[]>(endpoint);
      setProjects(rows);
      const selected = rows.find(({ id }) => id === project.id);
      if (!selected) throw new Error('This project could not be found. Refresh the editor.');
      openDraft(selected);
    });
  }

  function change(fields: Partial<EditorProject>) {
    setDraft((current) => current ? { ...current, ...fields } : null);
    setDirty(true);
    setNotice('');
  }

  function registerSaved(project: EditorProject) {
    setProjects((current) => current.some(({ id }) => id === project.id)
      ? current.map((item) => item.id === project.id ? project : item)
      : [...current, project]);
    openDraft(project);
  }

  const stack = stackText.split(',').map((value) => value.trim()).filter(Boolean);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft) return;
    const { id, slug, revision, published, has_draft, ...fields } = draft;
    const data = { ...fields, stack };
    await run(async () => {
      const saved = await api<EditorProject>(id ? `${endpoint}/${id}` : endpoint, {
        method: id ? 'PUT' : 'POST',
        body: JSON.stringify(id ? { ...data, revision } : { ...data, slug }),
      });
      registerSaved(saved);
      setNotice('Draft saved. Preview it or publish when you’re ready.');
    });
  }

  async function apply(action: 'publish' | 'unpublish' | 'discard-draft') {
    if (!draft?.id || dirty) return;
    if (action === 'discard-draft' && !window.confirm('Discard this draft and reopen the published version?')) return;
    if (action === 'unpublish' && !window.confirm('Hide this project and its case study from the public site?')) return;
    const messages = {
      publish: 'Project published. Visitors can now see this version.',
      unpublish: 'Project unpublished. You can republish it from here.',
      'discard-draft': 'Draft discarded. The published version is open.',
    };
    await run(async () => {
      const saved = await api<EditorProject>(`${endpoint}/${draft.id}/${action}`, {
        method: 'POST', body: JSON.stringify({ revision: draft.revision }),
      });
      registerSaved(saved);
      setNotice(messages[action]);
    });
  }

  async function upload(file?: File, index?: number) {
    if (!file || !draft) return;
    await run(async () => {
      if (file.size > 5 * 1024 * 1024) throw new Error('Choose an image no larger than 5 MB.');
      const form = new FormData();
      form.set('file', file);
      const { id } = await api<{ id: string }>('/api/editor/images', { method: 'POST', body: form });
      const images = [...draft.images];
      if (index !== undefined) {
        images[index] = { ...images[index], id };
      } else {
        images.push({ id, title: file.name.replace(/\.[^.]+$/, '').slice(0, 160), alt: '', caption: '' });
      }
      change({ images });
      setNotice('Screenshot uploaded. Save the draft to keep it in this project.');
    });
  }

  function updateImage(index: number, fields: Partial<ProjectImage>) {
    if (!draft) return;
    change({ images: draft.images.map((image, position) => index === position ? { ...image, ...fields } : image) });
  }

  function moveImage(index: number, step: number) {
    if (!draft) return;
    const images = [...draft.images];
    [images[index], images[index + step]] = [images[index + step], images[index]];
    change({ images });
  }

  async function signOut() {
    if (dirty && !window.confirm('Sign out and discard unsaved edits?')) return;
    await run(async () => {
      await api('/api/editor/session', { method: 'DELETE' });
      openDraft(null);
      setProjects([]);
      setSession('signed-out');
      setWorkspace('overview');
    });
  }

  if (session !== 'signed-in') return <Login loading={session === 'loading'} busy={busy} error={error} signIn={signIn} />;

  const stats = [
    { count: projects.length, label: 'Projects', icon: FolderOpen },
    { count: projects.filter((project) => project.published).length, label: 'Published projects', icon: CircleCheck },
    { count: projects.filter((project) => project.has_draft).length, label: 'Project drafts', icon: FilePenLine },
  ];
  return (
    <div className="studio-shell">
      <aside className="studio-sidebar">
        <EditorBrand />
        {sidebarLinks()}
        <div className="studio-account"><span className="studio-icon"><UserRound size={17} /></span><span><strong>Portfolio editor</strong><small>Local workspace</small></span></div>
      </aside>
      <dialog className="studio-drawer" ref={drawer} aria-label="Editor menu"
        onClick={(event) => { if (event.target === event.currentTarget) drawer.current?.close(); }}>
        <div className="studio-drawer-content">
          <div className="studio-drawer-header"><EditorBrand /><button className="editor-button icon" type="button" aria-label="Close editor menu" onClick={() => drawer.current?.close()}><X size={18} /></button></div>
          {sidebarLinks()}
        </div>
      </dialog>
      <div className="studio-body">
        <header className="editor-header">
          <div className="studio-topbar">
            <button type="button" className="editor-button icon studio-menu" aria-label="Open editor menu" onClick={() => drawer.current?.showModal()}><Menu size={20} /></button>
            <p className="studio-crumb"><span>Workspace / </span>{workspaceLabels[workspace]}</p>
            <div className="editor-header-actions">
              <a className="editor-button ghost" href="/portfolio/" target="_blank" rel="noreferrer">View portfolio <ArrowUpRight size={16} /></a>
              <button className="editor-button ghost" type="button" disabled={busy} onClick={signOut}><LogOut size={16} /> Sign out</button>
            </div>
          </div>
        </header>
        <main className="studio-main editor-main">
          <div className="editor-heading">
            <p className="eyebrow">Portfolio admin</p>
            <h1 className="display">{workspaceLabels[workspace]}</h1>
          </div>

          <div className="editor-feedback" aria-live="polite">
            {error && <p className="editor-error" role="alert">{error}</p>}
            {notice && <p className="editor-notice" role="status">{notice}</p>}
          </div>

          {workspace === 'overview' && <>
            <section className="studio-welcome"><div><h2>Manage your portfolio</h2><p>Edit your projects, case studies and public pages.</p></div>
              <button type="button" className="editor-button primary" onClick={() => navigate('projects')}>Manage projects <ArrowRight size={17} /></button></section>
            <div className="studio-stats">
              {stats.map(({ count, label, icon: Icon }) =>
                <article className="editor-panel studio-stat" key={label}><div><p>{label}</p><strong>{count}</strong></div><span className="studio-icon"><Icon size={19} /></span></article>)}
            </div>
            <section className="editor-panel studio-pages"><h2>Public pages</h2>
              {pageNav.map(([key, Icon]) => <button key={key} type="button" onClick={() => navigate(key)}><span className="studio-icon"><Icon size={17} /></span><strong>{sectionLabels[key]}</strong><ArrowRight size={17} /></button>)}
            </section>
          </>}
          {workspace !== 'overview' && workspace !== 'projects' && <SectionEditor key={workspace} section={workspace} dirty={dirty} onDirty={setDirty} onBusy={setBusy} />}
          {workspace === 'projects' && (
          <div className="editor-layout">
            <aside className="editor-panel editor-list">
              <div className="editor-list-heading"><h2>Projects</h2>
                <button className="editor-button accent" type="button" disabled={busy} onClick={() => chooseProject(initialDraft)}><Plus size={17} /> New</button>
              </div>
              <ul>
                {projects.map((project) => (
                  <li key={project.id}>
                    <button type="button" disabled={busy} aria-pressed={draft?.id === project.id}
                      onClick={() => chooseProject(project)}>
                      <strong>{project.title}</strong><small>{statusOf(project)}</small>
                    </button>
                  </li>
                ))}
              </ul>
              {projects.length === 0 && <p className="muted">No projects yet.</p>}
            </aside>

            {!draft && <section className="editor-panel editor-empty"><FolderOpen size={29} /><h2>Choose a project</h2><p className="muted">Select an existing case study or create a new one.</p></section>}
            {draft && (
              <div className="editor-workspace">
                <div className="editor-panel editor-workspace-heading">
                  <div><p className="eyebrow">{dirty ? 'Unsaved changes' : draft.id ? statusOf(draft) : 'New draft'}</p>
                    <h2>{draft.title || 'New project'}</h2>
                  </div>
                  <div className="editor-actions">
                    <button type="button" className="editor-button" aria-pressed={preview} disabled={busy} onClick={() => setPreview(!preview)}>
                      <Eye size={16} /> {preview ? 'Back to editing' : 'Preview'}
                    </button>
                    {draft.published && <a className="editor-button ghost" href={projectUrl(draft.slug)} target="_blank" rel="noreferrer">Open live <ArrowUpRight size={16} /></a>}
                  </div>
                </div>

                {preview ? (
                  <div className="editor-panel editor-preview">
                    <p className="preview-label">{dirty ? 'Preview of unsaved changes' : 'Project preview'}</p>
                    <ProjectDetail project={{ ...draft, stack }} preview />
                  </div>
                ) : (
                  <form onSubmit={save} className="editor-form" id="project-form">
                    <fieldset disabled={busy}>
                      <section className="editor-panel">
                        <h3>Project card</h3>
                        <div className="editor-input-grid">
                          <label>Project title<input required maxLength={200} value={draft.title} onChange={(event) => {
                            const title = event.target.value;
                            const slug = !draft.id && draft.slug === slugify(draft.title) ? slugify(title) : draft.slug;
                            change({ title, slug });
                          }} /></label>
                          <label>URL slug<input required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={100} readOnly={Boolean(draft.id)}
                            value={draft.slug} onChange={(event) => change({ slug: event.target.value })} /></label>
                          <label>Category<input maxLength={120} value={draft.category} onChange={(event) => change({ category: event.target.value })} /></label>
                          <label>Display order<input type="number" min={0} max={9999} required value={draft.sort_order}
                            onChange={(event) => change({ sort_order: Number(event.target.value) })} /><small>Lower numbers appear first.</small></label>
                        </div>
                        <label>Short description<textarea rows={3} required maxLength={2000}
                          value={draft.summary} onChange={(event) => change({ summary: event.target.value })} /></label>
                      </section>

                      <section className="editor-panel">
                        <h3>Case study</h3>
                        <label>Case study headline<input maxLength={200} value={draft.headline} onChange={(event) => change({ headline: event.target.value })} /></label>
                        {sections.map(([field, label]) => (
                          <label key={field}>{label}
                            <textarea rows={4} maxLength={8000} value={draft[field]}
                              onChange={(event) => change({ [field]: event.target.value })} />
                          </label>
                        ))}
                        <label>Tech stack<input value={stackText} onChange={(event) => {
                          setStackText(event.target.value);
                          setDirty(true);
                          setNotice('');
                        }} placeholder="PHP, MySQL, JavaScript" /><small>Separate technologies with commas.</small></label>
                      </section>

                      <section className="editor-panel">
                        <h3>Screenshots</h3>
                        <p className="muted">The first image appears on the project card and at the top of the case study. Upload PNG, JPEG or WebP images up to 5 MB each.</p>
                        <div className="editor-images">
                          {draft.images.map((image, index) => (
                            <article className="editor-image" key={image.id}>
                              <div className="editor-image-meta">
                                <img src={imageUrl(image, true)} alt={image.alt || image.title} loading="lazy" />
                                <span>{index === 0 ? 'Cover screenshot' : `Screenshot ${index + 1}`}</span>
                                <div className="editor-image-actions">
                                  <button className="editor-button icon" type="button" disabled={index === 0} aria-label={`Move screenshot ${index + 1} up`} onClick={() => moveImage(index, -1)}><ArrowUp size={15} /></button>
                                  <button className="editor-button icon" type="button" disabled={index === draft.images.length - 1} aria-label={`Move screenshot ${index + 1} down`} onClick={() => moveImage(index, 1)}><ArrowDown size={15} /></button>
                                  <button className="editor-button icon" type="button" aria-label={`Remove screenshot ${index + 1}`} onClick={() => change({ images: draft.images.filter((_, position) => position !== index) })}><Trash2 size={15} /></button>
                                </div>
                              </div>
                              <div>
                                <label>Screenshot title<input required maxLength={160} value={image.title} onChange={(event) => updateImage(index, { title: event.target.value })} /></label>
                                <label>Alt text<input required maxLength={300} value={image.alt} onChange={(event) => updateImage(index, { alt: event.target.value })} /></label>
                                <label>Caption<textarea rows={2} maxLength={500} value={image.caption} onChange={(event) => updateImage(index, { caption: event.target.value })} /></label>
                                <label className="editor-button file-button"><Upload size={15} /> Replace image
                                  <input type="file" aria-label={`Replace screenshot ${index + 1}`} accept="image/png,image/jpeg,image/webp"
                                    onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; void upload(file, index); }} />
                                </label>
                              </div>
                            </article>
                          ))}
                        </div>
                        {draft.images.length < maxImages && (
                          <label className="editor-button file-button"><ImagePlus size={16} /> Add screenshot
                            <input type="file" aria-label="Add screenshot" accept="image/png,image/jpeg,image/webp"
                              onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; void upload(file); }} />
                          </label>
                        )}
                      </section>
                    </fieldset>
                  </form>
                )}

                <div className="editor-panel editor-toolbar">
                  {!preview && <button className="editor-button primary" type="submit" form="project-form" disabled={busy}><Save size={16} /> Save draft</button>}
                  <button className="editor-button accent" type="button" disabled={busy || dirty || !draft.id || (draft.published && !draft.has_draft)} onClick={() => apply('publish')}>Publish project</button>
                  {draft.published && <button className="editor-button" type="button" disabled={busy || dirty} onClick={() => apply('unpublish')}>Unpublish</button>}
                  {draft.published && draft.has_draft && <button className="editor-button ghost" type="button" disabled={busy || dirty} onClick={() => apply('discard-draft')}>Discard draft</button>}
                  {dirty && <span className="muted">Save your draft before publishing.</span>}
                </div>
                {(notice || error) && <p className={error ? 'editor-error' : 'editor-notice'}>{error || notice}</p>}
              </div>
            )}
          </div>
        )}
        </main>
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<Editor />);
