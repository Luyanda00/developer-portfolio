import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Check, Eye, ImagePlus, Plus, Save, Trash2 } from 'lucide-react';
import { api } from './project-api';
import { portraitUrl, sectionLabels } from './site-content';
import type { Achievement, Qualification, SectionKey, SiteContent } from './site-content';
import hero from './assets/hero-portrait.webp';
import about from './assets/about-portrait.webp';
import contact from './assets/contact-portrait.webp';

type Section = SiteContent[SectionKey];
type RecordState = { revision: number; published: Section; draft: Section | null };
type Field = { key: string; label: string; kind?: 'textarea' | 'list' | 'email' | 'url' | 'tel' };
const fields: Partial<Record<SectionKey, Field[]>> = {
  home: [
    { key: 'availability', label: 'Availability message', kind: 'textarea' },
    { key: 'role', label: 'Role headline' }, { key: 'specialty', label: 'Role specialty' },
    { key: 'footerRole', label: 'Footer role' },
  ],
  about: [{ key: 'bio', label: 'Biography', kind: 'textarea' }, { key: 'skills', label: 'Skills', kind: 'list' }],
  contact: [
    { key: 'intro', label: 'Introduction', kind: 'textarea' },
    { key: 'email', label: 'Public email', kind: 'email' },
    { key: 'phone', label: 'Public phone number', kind: 'tel' },
    { key: 'dial', label: 'Dialling number', kind: 'tel' },
    { key: 'github', label: 'GitHub URL', kind: 'url' },
    { key: 'linkedin', label: 'LinkedIn URL', kind: 'url' },
  ],
};
const portraits = { home: hero, about, contact };
const entryFields: Field[] = [
  { key: 'title', label: 'Title' }, { key: 'label', label: 'Subtitle or award' },
  { key: 'description', label: 'Description', kind: 'textarea' },
  { key: 'tags', label: 'Skills or technologies', kind: 'list' },
  { key: 'link', label: 'Credential or award link', kind: 'url' },
];
const qualificationFields: Field[] = [...entryFields, { key: 'institution', label: 'Institution' }, { key: 'modules', label: 'Modules', kind: 'list' }];

function ContentField({ field, value, change }: { field: Field; value: unknown; change: (value: string | string[]) => void }) {
  const { kind, key, label } = field;
  return <label>{label}
    {kind === 'list' ? <ListInput label={label} values={value as string[]} change={change} />
      : kind === 'textarea' ? <textarea aria-label={label} rows={key === 'availability' ? 2 : 5} maxLength={key === 'availability' ? 160 : 5000} value={String(value)} onChange={(e) => change(e.target.value)} />
      : <input aria-label={label} required={kind !== 'url'} type={kind ?? 'text'} maxLength={kind === 'url' ? 1000 : key === 'email' ? 254 : 160}
          value={String(value)} onChange={(e) => change(e.target.value)} />}
    {key === 'dial' && <small>Use the international format, for example +27 followed by the number.</small>}
  </label>;
}

function ListInput({ label, values, change }: { label: string; values: string[]; change: (value: string[]) => void }) {
  const [text, setText] = useState(values.join('\n'));
  return <><textarea aria-label={label} rows={4} value={text} onChange={(e) => {
    setText(e.target.value);
    change(e.target.value.split('\n').map((line) => line.trim()).filter(Boolean));
  }} /><small>Enter one item per line.</small></>;
}

export function SectionEditor({ section, dirty, onDirty, onBusy }: {
  section: SectionKey; dirty: boolean; onDirty: (dirty: boolean) => void; onBusy: (busy: boolean) => void;
}) {
  const path = `/api/editor/site/${section}`;
  const [record, setRecord] = useState<RecordState>();
  const [content, setContent] = useState<Section>();
  const [editingKey, setEditingKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    api<RecordState>(path, { signal: controller.signal }).then((value) => {
      setRecord(value); setContent(value.draft ?? value.published);
    }).catch((problem: Error) => { if (!controller.signal.aborted) setError(problem.message); });
    return () => controller.abort();
  }, [path]);

  async function run(task: () => Promise<void>) {
    setBusy(true); onBusy(true); setError(''); setNotice('');
    try { await task(); }
    catch (problem) { setError(problem instanceof Error ? problem.message : 'The request failed.'); }
    finally { setBusy(false); onBusy(false); }
  }

  function change(next: Section) {
    setContent(next); onDirty(true); setNotice('');
  }

  function apply(action: 'save' | 'publish' | 'discard') {
    if (!record || !content) return;
    if (action === 'discard' && !window.confirm('Discard this page draft?')) return;
    void run(async () => {
      const body = action === 'save' ? { revision: record.revision, content } : { revision: record.revision };
      const response = await api<RecordState>(action === 'save' ? path : `${path}/${action}`, {
        method: action === 'save' ? 'PUT' : 'POST', body: JSON.stringify(body),
      });
      setRecord(response); setContent(response.draft ?? response.published);
      setEditingKey((key) => key + 1);
      onDirty(false);
      setNotice(action === 'save' ? 'Page draft saved.' : action === 'publish' ? 'Page published.' : 'Page draft discarded.');
    });
  }

  function upload(file?: File) {
    if (!file || !content || !('portrait' in content)) return;
    void run(async () => {
      if (file.size > 5 * 1024 * 1024) throw new Error("Choose an image no larger than 5 MB.");
      const form = new FormData(); form.set('file', file);
      const { id } = await api<{ id: string }>('/api/editor/images', { method: 'POST', body: form });
      change({ ...content, portrait: id });
    });
  }

  const entries: (Qualification | Achievement)[] | null = content && 'entries' in content ? content.entries : null;
  function replaceEntries(next: (Achievement | Qualification)[]) {
    change({ entries: next } as Section);
    setEditingKey((key) => key + 1);
  }

  function reorder(index: number, offset: number) {
    if (!entries) return;
    const next = [...entries];
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    replaceEntries(next);
  }

  if (!record || !content) return <p className={error ? 'editor-error' : 'muted'} role={error ? 'alert' : 'status'}>{error || 'Loading page…'}</p>;

  return <div className="editor-workspace">
    <div className="editor-panel editor-workspace-heading">
      <div><p className="eyebrow">{dirty ? 'Unsaved changes' : record.draft ? 'Live · draft saved' : 'Live'}</p>
        <h2>{sectionLabels[section]} content</h2></div>
      <button type="button" className="editor-button" aria-pressed={preview} disabled={busy} onClick={() => setPreview(!preview)}><Eye size={16} /> {preview ? 'Back to editing' : 'Preview'}</button>
    </div>
    {preview ? <section className="editor-panel section-preview" aria-label="Page preview">
      <p className="eyebrow">Draft preview</p>
      {'portrait' in content && section in portraits &&
        <img className="portrait-preview" src={portraitUrl(content.portrait, portraits[section as keyof typeof portraits], true)} alt={content.portraitAlt} />}
      {entries?.map((entry, index) => <article key={index}><h3>{entry.title || 'Untitled entry'}</h3>
        <p>{entry.label}</p>{'institution' in entry && <p>{entry.institution}</p>}<p>{entry.description}</p>
        {entry.tags.length > 0 && <p>{entry.tags.join(' · ')}</p>}
        {'modules' in entry && entry.modules.length > 0 && <p>{entry.modules.join(' · ')}</p>}
        {entry.link && <p>{entry.link}</p>}</article>)}
      <dl>{fields[section]?.map(({ key, label }) => {
        const value: unknown = Reflect.get(content, key);
        return <div key={key}><dt>{label}</dt><dd>{Array.isArray(value) ? value.join(' · ') : String(value)}</dd></div>;
      })}</dl>
    </section> : <form className="editor-form" id="section-form" onSubmit={(e) => { e.preventDefault(); apply('save'); }}>
      <fieldset disabled={busy} key={editingKey}>
        {fields[section] && <section className="editor-panel">
          <h3>Page details</h3>
          {fields[section].map((field) => <ContentField key={field.key} field={field} value={Reflect.get(content, field.key)}
            change={(value) => change({ ...content, [field.key]: value })} />)}
        </section>}
        {'portrait' in content && section in portraits && <section className="editor-panel">
          <h3>Portrait</h3>
          <img className="portrait-preview" src={portraitUrl(content.portrait, portraits[section as keyof typeof portraits], true)} alt={content.portraitAlt} />
          <label>Portrait alt text<input value={content.portraitAlt} required maxLength={160}
            onChange={(e) => change({ ...content, portraitAlt: e.target.value })} /></label>
          <div className="editor-actions">
            <label className="editor-button file-button"><ImagePlus size={16} /> Upload portrait
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => {
                const file = e.target.files?.[0]; e.target.value = ''; upload(file);
              }} />
            </label>
            {content.portrait && <button className="editor-button" type="button" onClick={() => change({ ...content, portrait: null })}>Restore original portrait</button>}
          </div>
        </section>}
        {entries && <section className="editor-panel">
          <div className="editor-list-heading"><h3>{section === 'qualifications' ? 'Qualifications' : 'Certificates and awards'}</h3>
            <button className="editor-button accent" type="button" disabled={entries.length >= 30} onClick={() => {
              const blank: Achievement = { title: '', label: '', description: '', tags: [], link: '' };
              replaceEntries([...entries, section === 'qualifications' ? { ...blank, institution: '', modules: [] } : blank]);
            }}><Plus size={17} /> Add entry</button></div>
          {entries.map((entry, index) => <article className="section-entry" key={index}>
            <div className="editor-list-heading"><strong>{entry.title || 'New entry'}</strong><div className="editor-actions">
              <button className="editor-button icon" aria-label={`Move entry ${index + 1} up`} disabled={index === 0} type="button" onClick={() => reorder(index, -1)}><ArrowUp size={16} /></button>
              <button className="editor-button icon" aria-label={`Move entry ${index + 1} down`} disabled={index === entries.length - 1} type="button" onClick={() => reorder(index, 1)}><ArrowDown size={16} /></button>
              <button className="editor-button icon" aria-label={`Remove entry ${index + 1}`} type="button" onClick={() => replaceEntries(entries.filter((_, position) => position !== index))}><Trash2 size={16} /></button>
            </div></div>
            {(section === 'qualifications' ? qualificationFields : entryFields).map((field) =>
              <ContentField key={field.key} field={field} value={Reflect.get(entry, field.key)}
                change={(value) => change({ entries: entries.map((item, position) => position === index ? { ...item, [field.key]: value } : item) } as Section)} />)}
          </article>)}
          {entries.length === 0 && <p className="muted">No entries yet.</p>}
        </section>}
      </fieldset>
    </form>}
    <div className="editor-panel editor-toolbar">
      {!preview && <button className="editor-button primary" type="submit" form="section-form" disabled={busy || !dirty}><Save size={16} /> Save draft</button>}
      <button className="editor-button accent" type="button" disabled={busy || dirty || !record.draft} onClick={() => apply('publish')}><Check size={16} /> Publish page</button>
      <button className="editor-button ghost" type="button" disabled={busy || dirty || !record.draft} onClick={() => apply('discard')}>Discard draft</button>
      {dirty && <span className="muted">Save your draft before publishing.</span>}
    </div>
    {error && <p className="editor-error" role="alert">{error}</p>}
    {notice && <p className="editor-notice" role="status">{notice}</p>}
  </div>;
}
