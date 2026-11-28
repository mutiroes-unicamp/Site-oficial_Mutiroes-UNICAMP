import type { ReactNode } from 'react'
import { normalizar } from '../../lib/formato'
import type { Pergunta, TipoPergunta } from '../../lib/tipos'
import { Botao, Cartao, Entrada, Selecao } from '../../ui'

const MODELOS: Record<string, Pergunta[]> = {
  Carona: [
    { id: 'precisa_carona', rotulo: 'Você precisará de carona para ir ao evento?', tipo: 'sim_nao', obrigatoria: true },
    { id: 'oferece_carona', rotulo: 'Você pode oferecer carona no seu carro?', tipo: 'sim_nao', obrigatoria: true },
    { id: 'vagas_carona', rotulo: 'Se sim, quantas vagas?', tipo: 'numero' },
  ],
  'Créditos de extensão': [
    { id: 'validar_creditos', rotulo: 'Você deseja validar créditos de extensão com este evento?', tipo: 'sim_nao', obrigatoria: true },
  ],
}

const ROTULO_TIPO: Record<TipoPergunta, string> = { texto: 'Texto', sim_nao: 'Sim / Não', numero: 'Número', opcao: 'Lista de opções' }

function slug(s: string, usados: Set<string>) {
  const base = normalizar(s).replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40) || 'pergunta'
  let id = base
  for (let i = 2; usados.has(id); i++) id = `${base}_${i}`
  return id
}

/** Perguntas prontas para gravar (sem vazias, opções aparadas), ou a mensagem de erro. */
export function limparPerguntas(ps: Pergunta[]): Pergunta[] | string {
  const limpas = ps
    .filter((p) => p.rotulo.trim())
    .map((p) => ({
      id: p.id, rotulo: p.rotulo.trim(), tipo: p.tipo, obrigatoria: !!p.obrigatoria,
      ...(p.tipo === 'opcao' ? { opcoes: (p.opcoes ?? []).map((o) => o.trim()).filter(Boolean) } : {}),
    }))
  if (limpas.some((p) => p.tipo === 'opcao' && !(p.opcoes ?? []).length)) {
    return 'Perguntas do tipo "lista de opções" precisam de ao menos uma opção.'
  }
  return limpas
}

/** Editor das perguntas do formulário de inscrição (usado no evento e no template da categoria). */
export function EditorPerguntas({
  perguntas, set, titulo = 'Formulário de inscrição', explicacao, extra,
}: {
  perguntas: Pergunta[]
  set: (ps: Pergunta[]) => void
  titulo?: string
  explicacao: ReactNode
  /** botões extras no topo (ex.: aplicar o padrão da categoria) */
  extra?: ReactNode
}) {
  const setPergunta = (i: number, p: Partial<Pergunta>) => set(perguntas.map((x, j) => (j === i ? { ...x, ...p } : x)))
  function adicionar(novas: Pergunta[]) {
    const usados = new Set(perguntas.map((x) => x.id))
    const comId = novas.map((n) => {
      const id = n.id && !usados.has(n.id) ? n.id : slug(n.rotulo || 'pergunta', usados)
      usados.add(id)
      return { ...n, id }
    })
    set([...perguntas, ...comId])
  }
  function mover(i: number, d: -1 | 1) {
    const ps = [...perguntas]
    const j = i + d
    if (j < 0 || j >= ps.length) return
    ;[ps[i], ps[j]] = [ps[j], ps[i]]
    set(ps)
  }

  return (
    <Cartao
      titulo={titulo}
      acoes={<>
        {extra}
        {Object.keys(MODELOS).map((m) => (
          <Botao key={m} type="button" variante="secundario" onClick={() => adicionar(MODELOS[m])}>+ {m}</Botao>
        ))}
      </>}
    >
      <p className="mb-4 text-sm text-stone-500">{explicacao}</p>
      <div className="space-y-3">
        {perguntas.map((p, i) => (
          <div key={p.id + i} className="rounded-lg border border-stone-200 p-3">
            <div className="grid gap-3 sm:grid-cols-[1fr_12rem]">
              <Entrada placeholder="Pergunta" aria-label="Pergunta" value={p.rotulo} onChange={(e) => setPergunta(i, { rotulo: e.target.value })} />
              <Selecao aria-label="Tipo de resposta" value={p.tipo} onChange={(e) => setPergunta(i, { tipo: e.target.value as TipoPergunta })}>
                {Object.entries(ROTULO_TIPO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Selecao>
            </div>
            {p.tipo === 'opcao' && (
              <Entrada
                className="mt-2" placeholder="Opções separadas por vírgula" aria-label="Opções"
                value={(p.opcoes ?? []).join(', ')}
                onChange={(e) => setPergunta(i, { opcoes: e.target.value.split(',') })}
              />
            )}
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={!!p.obrigatoria} onChange={(e) => setPergunta(i, { obrigatoria: e.target.checked })} />
                Obrigatória
              </label>
              <div className="flex gap-1">
                <Botao type="button" variante="fantasma" onClick={() => mover(i, -1)} aria-label="Subir">↑</Botao>
                <Botao type="button" variante="fantasma" onClick={() => mover(i, 1)} aria-label="Descer">↓</Botao>
                <Botao type="button" variante="fantasma" onClick={() => set(perguntas.filter((_, j) => j !== i))}>Remover</Botao>
              </div>
            </div>
          </div>
        ))}
        <Botao type="button" variante="secundario" onClick={() => adicionar([{ id: '', rotulo: '', tipo: 'texto', obrigatoria: false }])}>+ Pergunta</Botao>
      </div>
    </Cartao>
  )
}
