import type { Section, Table } from '../projects/writeups'
import HudPanel from './HudPanel'

/** A project's details: numbered sections, each a heading, paragraphs and an optional table. */
export default function WriteUp({ sections }: { sections: Section[] }) {
  return (
    <HudPanel title="MISSION DETAILS" tag={`${sections.length} SECTIONS`} className="mt-10">
      <div className="max-w-3xl space-y-10">
        {sections.map((section, i) => (
          <section key={section.heading} aria-labelledby={`s-${i}`}>
            <h2
              id={`s-${i}`}
              className={`flex items-baseline gap-3 font-display text-xl font-bold tracking-wider sm:text-2xl ${
                section.warn ? 'text-hot' : 'text-neon'
              }`}
            >
              <span className="font-mono text-sm text-dim">{String(i + 1).padStart(2, '0')}</span>
              {section.heading}
            </h2>
            {section.body.map((para) => (
              <p key={para.slice(0, 40)} className="mt-3 text-lg leading-relaxed text-text/90">
                {para}
              </p>
            ))}
            {section.table && <ResultTable table={section.table} />}
          </section>
        ))}
      </div>
    </HudPanel>
  )
}

function ResultTable({ table }: { table: Table }) {
  return (
    <div className="mt-5 overflow-x-auto">
      <table className="w-full border-collapse font-mono text-xs sm:text-sm">
        <thead>
          <tr className="border-b border-neon/25 text-left text-dim">
            {table.head.map((h) => (
              <th key={h} scope="col" className="py-1.5 pr-3 font-normal sm:pr-4">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, r) => (
            <tr
              key={row[0]}
              className={`border-b border-neon/10 last:border-0 ${r === table.shipped ? 'bg-neon/[0.07] text-neon' : ''}`}
            >
              {row.map((cell, c) => (
                <td key={c} className={`py-1.5 pr-3 sm:pr-4 ${c > 0 ? 'tabular-nums' : ''}`}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-1.5 font-mono text-[11px] text-dim">// {table.caption}</p>
    </div>
  )
}
