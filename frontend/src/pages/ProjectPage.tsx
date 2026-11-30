import { useEffect } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import GlitchText from '../components/GlitchText'
import WriteUp from '../components/WriteUp'
import { findProject, neighbours } from '../data/projects'
import { WRITEUPS } from '../projects/writeups'
import { useTerminal } from '../terminal/context'
import NotFound from './NotFound'
import { useDocumentTitle } from '../useDocumentTitle'

export default function ProjectPage() {
  const { slug = '' } = useParams()
  const navigate = useNavigate()
  const terminal = useTerminal()
  const project = findProject(slug)
  useDocumentTitle(project ? `${project.codename} · ${project.title}` : 'Not found')

  // The button says ESC, so ESC has to work. Not while the terminal is open
  // (Escape closes that first) and not while something is being typed into.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || terminal.open) return
      const el = document.activeElement
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) return
      navigate('/')
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [navigate, terminal.open])

  if (!project) return <NotFound />
  const sections = WRITEUPS[project.slug] ?? []

  const linkClass =
    'border px-4 py-2 font-mono text-sm tracking-widest transition-colors'

  return (
    <div className="py-12">
      {/* The city behind this page is bright and busy, so the way back cannot
          be dim text on it. It is a lit HUD control with its own dark pane. */}
      <Link to="/#missions" className="hud-back group">
        <span className="hud-back-arrow">&lt;&lt;</span>
        <span>ALL MISSIONS</span>
        <span className="hud-back-key hidden pointer-fine:inline">ESC</span>
      </Link>
      <p className="mt-8 font-mono text-sm tracking-[0.3em] text-hot">MISSION · {project.title}</p>
      <GlitchText as="h1" text={project.codename} className="mt-2 font-display text-5xl font-black text-neon text-glow sm:text-7xl" />
      <p className="mt-4 max-w-3xl text-xl">{project.tagline}</p>

      <div className="mt-6 flex flex-wrap gap-2">
        {project.stack.map((s) => (
          <span key={s} className="border border-neon/30 bg-void/60 px-2 py-0.5 font-mono text-xs text-neon/80">
            {s}
          </span>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        <a
          href={project.repo}
          target="_blank"
          rel="noreferrer"
          className={`${linkClass} border-neon bg-neon/10 text-neon hover:bg-neon hover:text-void`}
        >
          VIEW SOURCE ON GITHUB &gt;&gt;
        </a>
        {project.results && (
          <a
            href={project.results}
            target="_blank"
            rel="noreferrer"
            className={`${linkClass} border-acid bg-acid/10 text-acid hover:bg-acid hover:text-void`}
          >
            VIEW PROJECT SITE &gt;&gt;
          </a>
        )}
      </div>

      <WriteUp sections={sections} />

      <Pager slug={project.slug} />
    </div>
  )
}

/** The missions either side of this one, so nobody has to go back to the list. */
function Pager({ slug }: { slug: string }) {
  const { prev, next } = neighbours(slug)
  const cell = 'group flex flex-col gap-1 border border-neon/30 bg-void/70 p-4 font-mono backdrop-blur transition-colors hover:border-neon hover:bg-neon/10'
  return (
    <nav aria-label="More missions" className="mt-16 grid gap-3 sm:grid-cols-2">
      <Link to={`/projects/${prev.slug}`} className={cell}>
        <span className="text-xs tracking-widest text-dim">&lt;&lt; PREVIOUS MISSION</span>
        <span className="font-display text-xl font-bold text-neon">{prev.codename}</span>
        <span className="text-xs text-text/70">{prev.title}</span>
      </Link>
      <Link to={`/projects/${next.slug}`} className={`${cell} sm:items-end sm:text-right`}>
        <span className="text-xs tracking-widest text-dim">NEXT MISSION &gt;&gt;</span>
        <span className="font-display text-xl font-bold text-neon">{next.codename}</span>
        <span className="text-xs text-text/70">{next.title}</span>
      </Link>
    </nav>
  )
}
