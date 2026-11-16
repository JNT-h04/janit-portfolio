import type { ComponentType } from 'react'
import { Link, useParams } from 'react-router-dom'
import { findProject, demoState, neighbours } from '../../data/projects'
import ProNotFound from './ProNotFound'
import { useDocumentTitle } from '../../useDocumentTitle'
import { COMPLEXITY } from './components/labels'
import Reveal from './components/Reveal'
import DemoUnavailable from '../../components/DemoUnavailable'
import HonestNotes from './components/HonestNotes'
import { NOTES_BY_SLUG } from '../../projects/notes'
import CortexPanel from './demos/CortexPanel'
import EchoPanel from './demos/EchoPanel'
import FracturePanel from './demos/FracturePanel'
import LexiconPanel from './demos/LexiconPanel'

// The same four demos the cyberpunk side has, in professional clothes. Both
// versions call the same hooks in src/projects, so neither can fall behind.
const PANELS: Record<string, ComponentType> = {
  'book-summarizer': LexiconPanel,
  'crack-severity': FracturePanel,
  'alzheimer-xai': CortexPanel,
  'meeting-assistant': EchoPanel,
}

export default function ProProjectPage() {
  const { slug = '' } = useParams()
  const project = findProject(slug)
  useDocumentTitle(project ? project.title : 'Not found')
  if (!project) return <ProNotFound />
  const Panel = PANELS[project.slug]
  const state = demoState(project)

  return (
    <article className="py-12">
      <Link
        to="/#work"
        className="inline-flex items-center gap-1.5 font-sans text-sm text-quiet transition-colors hover:text-coral"
      >
        <span aria-hidden>&larr;</span> All projects
      </Link>

      <header className="mt-8 border-b border-rule pb-8">
        <p className="font-sans text-xs tracking-[0.25em] text-quiet uppercase">
          Case study · <span className="font-code tracking-normal">{project.codename}</span>
        </p>
        <h1 className="mt-3 font-serif text-[clamp(2rem,5vw,3rem)] leading-tight text-ink">{project.title}</h1>
        <p className="mt-4 max-w-2xl font-sans text-[17px] leading-[1.7] text-quiet">{project.tagline}</p>

        <dl className="mt-7 flex flex-wrap gap-x-10 gap-y-4">
          <Fact label="Status">
            <span className="inline-flex items-center gap-1.5">
              <span className={`h-1.5 w-1.5 rounded-full ${project.online ? 'bg-coral' : 'bg-quiet/50'}`} />
              {{ live: 'Live demo below', offline: 'Demo offline', 'local-only': 'Runs locally', writeup: 'Write-up' }[state]}
            </span>
          </Fact>
          <Fact label="Compute">{COMPLEXITY[project.threat]}</Fact>
          <Fact label="Built with">
            <span className="flex flex-wrap gap-1.5">
              {project.stack.map((s) => (
                <span key={s} className="tone-chip rounded-full px-2.5 py-0.5 text-xs">
                  {s}
                </span>
              ))}
            </span>
          </Fact>
          {project.repo && (
            <Fact label="Code">
              <a href={project.repo} target="_blank" rel="noreferrer" className="text-coral underline-offset-2 hover:underline">
                GitHub repository
              </a>
            </Fact>
          )}
          {project.results && (
            <Fact label="Recorded results">
              <a href={project.results} target="_blank" rel="noreferrer" className="text-coral underline-offset-2 hover:underline">
                Replay real outputs
              </a>
            </Fact>
          )}
        </dl>
      </header>

      <section className="mt-10">
        <Reveal>
          <h2 className="mb-1 font-serif text-2xl text-ink">
            {state === 'live' ? 'Try it' : state === 'writeup' ? 'Results' : 'The demo'}
          </h2>
          <p className="mb-6 max-w-2xl font-sans text-[15px] leading-relaxed text-quiet">
            {state === 'live'
              ? 'This is the real system, running against the same backend. Use your own file, or pick one of the provided samples.'
              : state === 'writeup'
                ? 'There is no demo for this one: it is a model for a bank’s transaction stream, so there is nothing for a visitor to upload. These are the measured results, and the full code is on GitHub.'
                : 'The demo runs the real model on your own file. It is not a recording. It needs the API running, which this copy of the site does not have.'}
          </p>
        </Reveal>

        {state === 'writeup' ? null : Panel && state !== 'live' ? (
          <DemoUnavailable
            slug={project.slug}
            theme="paper"
            reason={state === 'local-only' ? 'no-backend' : 'switched-off'}
          />
        ) : Panel ? (
          <Panel />
        ) : (
          <div className="paper-card p-8 text-center">
            <p className="font-serif text-xl text-ink">The demo is still being built.</p>
            <p className="mt-2 font-sans text-sm text-quiet">
              {project.title} does not have a working demo on this site yet.
            </p>
          </div>
        )}

        {/* A live demo shows its own notes; anything else shows them here, so the
            write-up is never missing when the demo is. */}
        {state !== 'live' && NOTES_BY_SLUG[project.slug] && (
          <div className={state === 'writeup' ? '' : 'mt-8'}>
            <HonestNotes notes={NOTES_BY_SLUG[project.slug]} />
          </div>
        )}
      </section>

      <Pager slug={project.slug} />
    </article>
  )
}

/** Keep going without a trip back to the list: the projects either side. */
function Pager({ slug }: { slug: string }) {
  const { prev, next } = neighbours(slug)
  const card =
    'paper-card paper-card-hover group flex flex-col gap-1 p-5 font-sans transition-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-coral'
  return (
    <nav aria-label="More projects" className="mt-16 border-t border-rule pt-8">
      <div className="grid gap-4 sm:grid-cols-2">
        <Link to={`/projects/${prev.slug}`} className={card}>
          <span className="text-xs tracking-widest text-quiet uppercase">&larr; Previous project</span>
          <span className="font-serif text-lg text-ink group-hover:text-coral">{prev.title}</span>
        </Link>
        <Link to={`/projects/${next.slug}`} className={`${card} sm:items-end sm:text-right`}>
          <span className="text-xs tracking-widest text-quiet uppercase">Next project &rarr;</span>
          <span className="font-serif text-lg text-ink group-hover:text-coral">{next.title}</span>
        </Link>
      </div>
      <Link to="/#work" className="mt-6 inline-flex items-center gap-1.5 font-sans text-sm text-quiet hover:text-coral">
        <span aria-hidden>&larr;</span> All projects
      </Link>
    </nav>
  )
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="font-sans text-xs tracking-widest text-quiet uppercase">{label}</dt>
      <dd className="mt-1.5 font-sans text-sm text-ink">{children}</dd>
    </div>
  )
}
