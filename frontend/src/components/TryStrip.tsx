import { motion } from 'framer-motion'
import { startNovaTour } from '../layout/ufoEvents'
import { useTerminal } from '../terminal/context'

/**
 * Two buttons straight after the hero for the site's extras. Without them most
 * visitors scroll past the terminal and NOVA without noticing they are there.
 */
export default function TryStrip() {
  const terminal = useTerminal()

  const tiles = [
    {
      color: 'text-neon border-neon/50 hover:bg-neon/10',
      tag: '◈ GUIDE',
      title: 'TAKE THE TOUR',
      body: "NOVA, Janit's assistant in the corner, shows you around and answers questions about his projects. It can talk out loud too.",
      action: 'START TOUR',
      onClick: startNovaTour,
    },
    {
      color: 'text-hot border-hot/50 hover:bg-hot/10',
      tag: '>_ SHELL',
      title: 'HACK THE TERMINAL',
      body: 'A command line built into the site. Type help, projects or neofetch and it answers.',
      action: 'OPEN TERMINAL',
      onClick: () => terminal.setOpen(true),
    },
  ]

  return (
    <section aria-label="Site extras" className="pt-4 pb-6">
      <div className="grid gap-4 md:grid-cols-2">
        {tiles.map((t, i) => (
          <motion.button
            key={t.title}
            type="button"
            onClick={t.onClick}
            className={`group flex flex-col border bg-void/70 p-4 text-left font-mono backdrop-blur transition-colors ${t.color}`}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-40px' }}
            transition={{ delay: i * 0.08 }}
          >
            <span className="text-[11px] tracking-widest">{t.tag}</span>
            <span className="mt-2 font-display text-lg font-bold tracking-wider">{t.title}</span>
            <span className="mt-1.5 flex-1 text-sm leading-relaxed text-text/80">{t.body}</span>
            <span className="mt-4 text-sm tracking-widest">
              [ {t.action} <span className="inline-block transition-transform group-hover:translate-x-1">&gt;&gt;</span> ]
            </span>
          </motion.button>
        ))}
      </div>
    </section>
  )
}
