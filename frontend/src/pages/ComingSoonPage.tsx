import { Construction } from 'lucide-react'

export function ComingSoonPage({ title }: { title: string }) {
  return (
    <section>
      <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
      <div className="mt-6 flex min-h-72 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white text-center">
        <Construction size={28} className="text-slate-400" />
        <h2 className="mt-3 font-semibold text-slate-800">Module setup in progress</h2>
        <p className="mt-1 max-w-sm text-sm text-slate-500">
          The {title.toLowerCase()} module will be connected in the next implementation phase.
        </p>
      </div>
    </section>
  )
}
