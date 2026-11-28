import { useState } from 'react'
import { Link } from 'react-router'
import { CORES, useCategorias } from '../../banners'
import { ROTULO_INSCRICAO, TOM_INSCRICAO, TZ } from '../../lib/formato'
import type { EventoPublico, StatusInscricao } from '../../lib/tipos'
import { Selo } from '../../ui'

const SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
/** 'AAAA-MM-DD' do evento no horário de Brasília */
const dia = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: TZ })
const pad = (n: number) => String(n).padStart(2, '0')

/** Visão mensal dos próximos eventos. Navega do mês atual até o mês do último evento. */
export function Calendario({ eventos, minhas }: { eventos: EventoPublico[]; minhas: Map<number, StatusInscricao> }) {
  const cats = useCategorias()
  const hoje = dia(new Date().toISOString())
  const primeiro = hoje.slice(0, 7)
  const ultimo = eventos.reduce((m, e) => (dia(e.inicio).slice(0, 7) > m ? dia(e.inicio).slice(0, 7) : m), primeiro)
  const inicial = eventos.length ? dia(eventos[0].inicio).slice(0, 7) : primeiro
  const [mes, setMes] = useState(inicial < primeiro ? primeiro : inicial) // 'AAAA-MM'

  const [ano, m] = mes.split('-').map(Number)
  const mover = (d: number) => {
    const x = new Date(ano, m - 1 + d, 1)
    setMes(`${x.getFullYear()}-${pad(x.getMonth() + 1)}`)
  }
  const vazios = new Date(ano, m - 1, 1).getDay()
  const total = new Date(ano, m, 0).getDate()
  const porDia = new Map<string, EventoPublico[]>()
  for (const e of eventos) {
    const k = dia(e.inicio)
    if (k.startsWith(mes)) porDia.set(k, [...(porDia.get(k) ?? []), e])
  }
  const doMes = eventos.filter((e) => dia(e.inicio).startsWith(mes))
  const cor = (e: EventoPublico) => CORES[cats?.find((c) => c.nome === e.categoria)?.cor ?? 'vermelho'].amostra
  const nomeMes = new Date(ano, m - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }).replace(/^./, (l) => l.toUpperCase())

  return (
    <div className="rounded-xl border border-stone-200 bg-white shadow-xs">
      <div className="flex items-center justify-between border-b border-stone-100 px-4 py-3">
        <button onClick={() => mover(-1)} disabled={mes <= primeiro} aria-label="Mês anterior"
          className="rounded-lg px-3 py-1 text-lg text-stone-600 hover:bg-stone-100 disabled:opacity-30">‹</button>
        <h3 className="font-semibold" aria-live="polite">{nomeMes}</h3>
        <button onClick={() => mover(1)} disabled={mes >= ultimo} aria-label="Próximo mês"
          className="rounded-lg px-3 py-1 text-lg text-stone-600 hover:bg-stone-100 disabled:opacity-30">›</button>
      </div>

      <div className="grid grid-cols-7 text-center text-xs font-medium text-stone-500" aria-hidden>
        {SEMANA.map((s) => <div key={s} className="py-2">{s}</div>)}
      </div>
      <div className="grid grid-cols-7 border-t border-stone-100" aria-hidden>
        {Array.from({ length: vazios }, (_, i) => <div key={`v${i}`} className="min-h-14 border-b border-r border-stone-100 bg-stone-50/60 sm:min-h-24" />)}
        {Array.from({ length: total }, (_, i) => {
          const k = `${mes}-${pad(i + 1)}`
          const evs = porDia.get(k) ?? []
          return (
            <div key={k} className="min-h-14 border-b border-r border-stone-100 p-1 sm:min-h-24">
              <div className={`mb-1 flex size-6 items-center justify-center rounded-full text-xs ${k === hoje ? 'bg-marca-600 font-bold text-white' : k < hoje ? 'text-stone-300' : 'text-stone-600'}`}>
                {i + 1}
              </div>
              <div className="flex flex-wrap gap-1 sm:block sm:space-y-1">
                {evs.map((e) => (
                  <Link key={e.id} to={`/eventos/${e.id}`} tabIndex={-1}
                    className="flex min-w-0 items-center gap-1 rounded text-xs leading-tight text-stone-700 hover:bg-stone-100 sm:px-1 sm:py-0.5">
                    <span className={`size-2 shrink-0 rounded-full ${cor(e)}`} />
                    <span className="hidden truncate sm:inline">{minhas.has(e.id) && '✓ '}{e.titulo}</span>
                  </Link>
                ))}
              </div>
            </div>
          )
        })}
      </div>

      {/* Lista do mês: é a parte acessível e a leitura principal no celular */}
      <ul className="divide-y divide-stone-100">
        {doMes.length === 0 ? (
          <li className="px-4 py-4 text-center text-sm text-stone-500">Nenhum mutirão neste mês.</li>
        ) : doMes.map((e) => {
          const st = minhas.get(e.id)
          const d = new Date(e.inicio)
          return (
            <li key={e.id}>
              <Link to={`/eventos/${e.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-stone-50">
                <span className={`size-2.5 shrink-0 rounded-full ${cor(e)}`} aria-hidden />
                <span className="w-24 shrink-0 text-sm text-stone-500">
                  {d.toLocaleDateString('pt-BR', { timeZone: TZ, weekday: 'short', day: '2-digit', month: '2-digit' })}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{e.titulo}</span>
                {st && <Selo tom={TOM_INSCRICAO[st]}>{ROTULO_INSCRICAO[st]}</Selo>}
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
