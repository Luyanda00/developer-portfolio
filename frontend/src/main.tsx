import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ArrowDown, ArrowLeft, ArrowUpRight, Award, BookOpen,
  Check, CodeXml, Copy, GraduationCap, Mail, Menu, Moon, Phone, Sun, Trophy, X,
} from 'lucide-react';
import '@fontsource/anton/latin-400.css';
import '@fontsource/poppins/latin-400.css';
import '@fontsource/poppins/latin-600.css';
import '@fontsource/poppins/latin-700.css';
import '@fontsource/kaushan-script/latin-400.css';
import './styles.css';
import { SiteContentProvider, portraitUrl, useSiteContent } from './site-content';
import { ProjectDetail } from './ProjectDetail';
import { Action, PageIntro, Stack } from './project-components';
import { imageUrl, projectUrl } from './project-api';
import { useProject, useProjectCards } from './use-portfolio-resource';
import { pageLink } from './site-path';
import heroPortrait from './assets/hero-portrait.webp';
import aboutPortrait from './assets/about-portrait.webp';
import contactPortrait from './assets/contact-portrait.webp';

const page = document.body.dataset.page ?? 'home';
const currentSection = page === 'project' ? 'portfolio' : page;

const navigation = [
  ['about', 'About'],
  ['portfolio', 'Portfolio'],
  ['qualification', 'Qualification'],
  ['achievements', 'Achievements'],
  ['contact', 'Contact'],
] as const;

function Wordmark() {
  return <a className="wordmark" href={pageLink()} aria-label="Luyanda Nkosi home">LUYANDA<br />NKOSI<span>.</span></a>;
}

function Header() {
  const [light, setLight] = useState(document.documentElement.dataset.theme === 'light');
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const navigationRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (menuOpen) navigationRef.current?.querySelector('a')?.focus();
  }, [menuOpen]);

  function toggleTheme() {
    const theme = light ? 'dark' : 'light';
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#090909' : '#f8f6f0');
    setLight(!light);
    try { localStorage.setItem('portfolio-theme', theme); } catch { /* The current page still updates. */ }
  }

  return (
    <header className="site-header" onKeyDown={(event) => {
      if (event.key === 'Escape' && menuOpen) {
        setMenuOpen(false);
        menuButton.current?.focus();
      }
    }}>
      <div className="wrap header-inner">
        <Wordmark />
        <nav ref={navigationRef} id="primary-navigation" className={menuOpen ? 'nav open' : 'nav'} aria-label="Main navigation">
          {navigation.map(([route, label]) => (
            <a key={route} href={pageLink(route + '/')} aria-current={currentSection === route ? (page === 'project' ? 'location' : 'page') : undefined}>
              {label}
            </a>
          ))}
        </nav>
        <div className="header-actions">
          <button className="theme-switch" type="button" role="switch" aria-label="Light theme" aria-checked={light} onClick={toggleTheme}>
            <span>{light ? <Sun size={13} /> : <Moon size={13} />}</span>
          </button>
          <button ref={menuButton} className="menu-button" type="button" aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-controls="primary-navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>
    </header>
  );
}

function SocialLinks() {
  const { contact } = useSiteContent();
  return (
    <div className="social-links" aria-label="Social profiles">
      {contact.github && <a href={contact.github} aria-label="GitHub"><CodeXml size={17} aria-hidden="true" /></a>}
      {contact.linkedin && <a href={contact.linkedin} aria-label="LinkedIn"><span aria-hidden="true">in</span></a>}
    </div>
  );
}

function Footer() {
  const { home } = useSiteContent();
  return (
    <footer className="site-footer">
      <div className="wrap footer-inner">
        <Wordmark />
        <p>{home.footerRole}</p>
        <SocialLinks />
      </div>
    </footer>
  );
}

function ProjectCards({ heading: Heading = 'h3' }: { heading?: 'h2' | 'h3' }) {
  const result = useProjectCards(true);
  if (result.error) return <p role="alert" className="project-status">{result.error}</p>;
  if (!result.data) return <p role="status" className="project-status">Loading projects…</p>;
  if (!result.data.length) return <p className="project-status">No published projects yet.</p>;

  return (
    <div className="project-grid">
      {result.data.map((project) => (
        <a className="project-card" href={projectUrl(project.slug)} key={project.slug}>
          {project.cover && (
            <div className="project-preview">
              <img src={imageUrl(project.cover)} alt={project.cover.alt} loading="lazy" />
            </div>
          )}
          <div className="project-card-copy">
            {project.category && <p className="eyebrow">{project.category}</p>}
            <Heading className="project-title">{project.title}</Heading>
            <p>{project.summary}</p>
            <span className="card-link">Read case study <ArrowUpRight size={16} aria-hidden="true" /></span>
          </div>
        </a>
      ))}
    </div>
  );
}

function Home() {
  const { home } = useSiteContent();
  return (
    <>
      <section className="hero">
        <div className="wrap hero-inner">
          <h1 className="hero-title">
            <span className="hero-script">DEVELOPER</span>
            <span className="hero-word">PORTFOLIO</span>
          </h1>
          <img className="hero-portrait" src={portraitUrl(home.portrait, heroPortrait)} alt={home.portraitAlt} fetchPriority="high" />
          <div className="hero-left">
            <p><span className="status-dot" />{home.availability.split('\n').map((line, index) => <span key={index}>{index > 0 && <br />}{line}</span>)}</p>
            <SocialLinks />
          </div>
          <div className="hero-right">
            <p>{home.role}<br /><span>{home.specialty}</span></p>
            <a className="hero-jump" href="#selected-work">Selected work <ArrowDown size={17} aria-hidden="true" /></a>
          </div>
        </div>
      </section>
      <section className="wrap home-work" id="selected-work">
        <div className="section-heading"><h2 className="display">Selected work</h2><a className="text-link" href={pageLink('portfolio/')}>View portfolio <ArrowUpRight size={17} aria-hidden="true" /></a></div>
        <ProjectCards />
      </section>
    </>
  );
}

function About() {
  const { about } = useSiteContent();
  return (
    <section className="wrap page-section split-page">
      <div>
        <PageIntro label="Luyanda Nkosi" title="About me">
          {about.bio.split(/\n\s*\n/).filter(Boolean).map((paragraph, index) => <p key={index}>{paragraph}</p>)}
        </PageIntro>
        <Stack items={about.skills} />
        <div className="page-action"><Action href={pageLink('portfolio/')}>Explore the portfolio</Action></div>
      </div>
      <figure className="portrait-frame about-frame"><img src={portraitUrl(about.portrait, aboutPortrait)} alt={about.portraitAlt} /></figure>
    </section>
  );
}

function Portfolio() {
  return (
    <section className="wrap page-section">
      <PageIntro label="Selected work" title="Portfolio">
        <p>Engineering case studies from software I’ve built for real workflows.</p>
      </PageIntro>
      <ProjectCards heading="h2" />
    </section>
  );
}

function ProjectPage() {
  const slug = document.body.dataset.projectSlug ?? location.pathname.split('/').filter(Boolean)[1] ?? '';
  const result = useProject(slug);
  const cards = useProjectCards();
  const next = cards.data?.find((project) => project.slug !== slug);

  useEffect(() => {
    if (result.data) document.title = `${result.data.title} | Luyanda Nkosi`;
  }, [result.data]);

  if (result.data) return <ProjectDetail project={result.data} next={next} />;
  return (
    <section className="wrap page-section">
      <a className="back-link" href={pageLink('portfolio/')}><ArrowLeft size={17} aria-hidden="true" /> All projects</a>
      <h1 className="display">{result.missing ? 'Project not found' : result.error ? 'Project unavailable' : 'Loading project'}</h1>
      {result.error && !result.missing && <p role="alert">{result.error}</p>}
    </section>
  );
}

function CredentialLink({ link }: { link: string }) {
  return link ? <a className="text-link" href={link}>View credential <ArrowUpRight size={16} aria-hidden="true" /></a> : null;
}

function Qualification() {
  const { qualifications } = useSiteContent();
  return (
    <section className="wrap page-section">
      <PageIntro label="Education" title="Qualification" />
      {qualifications.entries.map((entry, index) => (
        <div className="credential-grid" key={index}>
          <article className="info-card featured-info">
            <GraduationCap className="feature-icon" size={28} aria-hidden="true" />
            <p className="eyebrow">{entry.label}</p>
            <h2>{entry.title}</h2>
            <p>{entry.institution}</p>
            <p className="muted">{entry.description}</p>
            {entry.tags.length > 0 && <Stack items={entry.tags} />}
            <CredentialLink link={entry.link} />
          </article>
          {entry.modules.length > 0 && <section className="info-card">
            <BookOpen className="feature-icon" size={25} aria-hidden="true" />
            <h2>Key modules</h2>
            <ul className="module-list">{entry.modules.map((module, position) => <li key={position}><Check size={16} aria-hidden="true" />{module}</li>)}</ul>
          </section>}
        </div>
      ))}
      {!qualifications.entries.length && <p className="muted">No qualifications have been published yet.</p>}
      <div className="page-action"><Action href={pageLink('achievements/')}>View achievements</Action></div>
    </section>
  );
}

function Achievements() {
  const { achievements } = useSiteContent();
  return (
    <section className="wrap page-section">
      <PageIntro label="Recognition & training" title="Achievements" />
      <div className="credential-grid achievement-grid">
        {achievements.entries.map((entry, index) => {
          const Icon = index === 0 ? Trophy : Award;
          return <article className={`info-card ${index === 0 ? 'featured-info' : ''}`} key={index}>
            <Icon className="feature-icon" size={26} aria-hidden="true" />
            <p className="eyebrow">{entry.label}</p>
            <h2>{entry.title}</h2>
            <p className="muted">{entry.description}</p>
            {entry.tags.length > 0 && <Stack items={entry.tags} />}
            <CredentialLink link={entry.link} />
          </article>;
        })}
      </div>
      {!achievements.entries.length && <p className="muted">No achievements have been published yet.</p>}
      <div className="page-action"><Action href={pageLink('contact/')}>Get in touch</Action></div>
    </section>
  );
}

function Contact() {
  const { contact } = useSiteContent();
  const [copyStatus, setCopyStatus] = useState('');

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(contact.email);
      setCopyStatus('Email address copied.');
    } catch {
      setCopyStatus('Select the email address to copy it.');
    }
  }

  return (
    <section className="wrap page-section split-page contact-page">
      <div>
        <PageIntro label="Contact" title="Get in touch">
          <p>{contact.intro}</p>
        </PageIntro>
        <address className="contact-methods">
          <div className="contact-row">
            <a href={`mailto:${contact.email}`}><Mail className="contact-icon" size={20} aria-hidden="true" /><span><strong>Email</strong>{contact.email}</span></a>
            <button type="button" className="copy-button" aria-label="Copy email address" onClick={copyEmail}><Copy size={17} /></button>
          </div>
          <div className="contact-row">
            <a href={`tel:${contact.dial}`}><Phone className="contact-icon" size={20} aria-hidden="true" /><span><strong>Phone</strong>{contact.phone}</span><ArrowUpRight className="contact-arrow" size={17} aria-hidden="true" /></a>
          </div>
        </address>
        <p className="copy-status" role="status">{copyStatus}</p>
        <SocialLinks />
      </div>
      <figure className="portrait-frame contact-frame"><img src={portraitUrl(contact.portrait, contactPortrait)} alt={contact.portraitAlt} /></figure>
    </section>
  );
}

const pages: Record<string, () => ReactNode> = { home: Home, about: About, portfolio: Portfolio, project: ProjectPage, qualification: Qualification, achievements: Achievements, contact: Contact };
const CurrentPage = pages[page] ?? Home;

createRoot(document.getElementById('root')!).render(
  <SiteContentProvider>
    <a className="skip-link" href="#main">Skip to content</a>
    <Header />
    <main id="main" tabIndex={-1}><CurrentPage /></main>
    <Footer />
  </SiteContentProvider>,
);
