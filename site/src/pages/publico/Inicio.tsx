import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { limparRa, raSalvo, raValido, salvarRa } from '../../lib/acesso'
import { fmtData, fmtHoras, ROTULO_INSCRICAO, TOM_INSCRICAO, TZ } from '../../lib/formato'
import { ok, supabase } from '../../lib/supabase'
import type { ConsultaRa, EstatisticasPublicas, EventoPublico, EventoRealizado, StatusInscricao } from '../../lib/tipos'
import { useDados } from '../../lib/useDados'
import { Banner, SeloCategoria } from '../../banners'
import { Aviso, Botao, Campo, Cartao, Carregando, Entrada, Numero, Selo, Vazio } from '../../ui'
import { Calendario } from './Calendario'
import { Responsavel } from './Responsavel'

type Consulta = { dados: ConsultaRa | null; erro: string | null; carregando: boolean }
/** Inscrições ativas (inscrito / lista de espera) por evento: marcam os cartões e o calendário */
const ATIVAS: StatusInscricao[] = ['inscrito', 'lista_espera']

export default function Inicio() {
  // O RA consultado alimenta o bloco de horas e as marcações "você está inscrito(a)" nos eventos
  const [ra, setRa] = useState(raSalvo())
  const consulta = useDados(async () => (ra ? (ok(await supabase.rpc('consultar_ra', { p_ra: ra })) as ConsultaRa | null) : null), [ra])
  const minhas = useMemo(
    () => new Map((consulta.dados?.participacoes ?? []).filter((x) => ATIVAS.includes(x.status)).map((x) => [x.evento_id, x.status])),
    [consulta.dados],
  )

  return (
    <div className="space-y-12">
      <section className="grid gap-6 md:grid-cols-[1fr_24rem] md:items-start">
        <div className="pt-2">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Mutirões UNICAMP</h1>
          <p className="mt-3 max-w-xl text-stone-600">
            Projeto de extensão com ações voluntárias de coleta, agrofloresta, adoção de animais e mais. Inscreva-se nos próximos
            mutirões, acompanhe suas horas de extensão e solicite a validação, tudo por aqui.
          </p>
          <a href="#eventos" className="mt-5 inline-block">
            <Botao tabIndex={-1}>Ver próximos mutirões</Botao>
          </a>
          <Impacto />
        </div>
        <BlocoHoras ra={ra} setRa={setRa} d={consulta} />
      </section>

      <ProximosEventos minhas={ra ? minhas : new Map()} />
      <ComoFunciona />
      <Realizados />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Minhas horas: sem RA mostra o campo; com RA mostra o saldo direto na home
// ---------------------------------------------------------------------------
function BlocoHoras({ ra, setRa, d }: { ra: string; setRa: (ra: string) => void; d: Consulta }) {
  const [digitado, setDigitado] = useState('')
  const [erro, setErro] = useState<string | null>(null)

  function consultar(e: FormEvent) {
    e.preventDefault()
    if (!raValido(digitado)) return setErro('Digite um RA com 5 ou 6 dígitos.')
    salvarRa(digitado)
    setRa(limparRa(digitado))
  }
  function trocar() {
    salvarRa(null)
    setRa('')
    setDigitado('')
  }

  if (!ra) {
    return (
      <Cartao titulo="Minhas horas">
        <form onSubmit={consultar} className="space-y-3">
          <Campo rotulo="RA" dica="Alunos da Unicamp: veja presenças, horas e solicitações.">
            <Entrada
              inputMode="numeric" autoComplete="off" placeholder="Ex.: 123456" value={digitado}
              onChange={(e) => { setDigitado(limparRa(e.target.value)); setErro(null) }}
            />
          </Campo>
          <Aviso>{erro}</Aviso>
          <Botao type="submit" className="w-full">Consultar</Botao>
        </form>
      </Cartao>
    )
  }

  const outroRa = <Botao variante="fantasma" className="px-2 py-1 text-xs" onClick={trocar}>Usar outro RA</Botao>
  if (d.carregando) return <Cartao titulo="Minhas horas"><Carregando /></Cartao>
  if (d.erro) return <Cartao titulo="Minhas horas" acoes={outroRa}><Aviso>{d.erro}</Aviso></Cartao>
  if (!d.dados) {
    return (
      <Cartao titulo={`RA ${ra}`} acoes={outroRa}>
        <p className="text-sm text-stone-700">
          Não encontramos participações para este RA. Confira o número ou, se ainda não participou,{' '}
          <a href="#eventos" className="font-medium text-marca-700 underline">inscreva-se em um mutirão</a>!
        </p>
      </Cartao>
    )
  }

  const c = d.dados
  const agora = Date.now()
  const proximas = c.participacoes.filter((p) => ATIVAS.includes(p.status) && new Date(p.inicio).getTime() > agora)
  return (
    <Cartao titulo={`Olá, ${c.primeiro_nome}!`} acoes={outroRa}>
      <div className="grid grid-cols-2 gap-2">
        <Numero rotulo="Acumuladas" valor={fmtHoras(c.horas?.horas_acumuladas)} />
        <Numero rotulo="Validadas" valor={fmtHoras(c.horas?.horas_validadas)} />
        <Numero rotulo="Em análise" valor={fmtHoras(c.horas?.horas_pendentes)} />
        <Numero rotulo="Disponíveis" valor={fmtHoras(c.horas?.horas_disponiveis)} destaque />
      </div>
      {proximas.length > 0 && (
        <div className="mt-4">
          <h3 className="text-xs font-medium uppercase tracking-wide text-stone-500">Suas próximas inscrições</h3>
          <ul className="mt-1 divide-y divide-stone-100 text-sm">
            {proximas.map((p) => (
              <li key={p.evento_id} className="flex items-center justify-between gap-2 py-2">
                <span className="min-w-0">
                  <span className="block truncate font-medium">{p.titulo}</span>
                  <span className="text-xs text-stone-500">{fmtData(p.inicio)}</span>
                </span>
                <Selo tom={TOM_INSCRICAO[p.status]}>{ROTULO_INSCRICAO[p.status]}</Selo>
              </li>
            ))}
          </ul>
        </div>
      )}
      <Link to="/consulta" className="mt-4 block text-sm font-medium text-marca-700 hover:underline">
        Ver detalhes, cancelar ou solicitar validação →
      </Link>
    </Cartao>
  )
}

// ---------------------------------------------------------------------------
// Números de impacto (some se falhar ou se ainda não houver mutirão realizado)
// ---------------------------------------------------------------------------
function Impacto() {
  const d = useDados(async () => ok(await supabase.rpc('estatisticas_publicas')) as EstatisticasPublicas, [])
  if (!d.dados || !d.dados.mutiroes) return null
  const n = (v: number) => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 0 })
  const itens = [
    [n(d.dados.mutiroes), 'mutirões realizados'],
    [n(d.dados.voluntarios), 'voluntários'],
    [n(d.dados.horas), 'horas de extensão'],
  ]
  return (
    <dl className="mt-8 grid max-w-xl grid-cols-3 gap-4 border-t border-stone-200 pt-5">
      {itens.map(([v, r]) => (
        <div key={r}>
          <dt className="sr-only">{r}</dt>
          <dd className="text-2xl font-bold text-marca-700 sm:text-3xl">{v}</dd>
          <dd className="text-xs text-stone-500 sm:text-sm" aria-hidden>{r}</dd>
        </div>
      ))}
    </dl>
  )
}

// ---------------------------------------------------------------------------
// Próximos eventos, com filtro por categoria
// ---------------------------------------------------------------------------
const MINHAS = '\u0000minhas' // filtro "Minhas inscrições" (não colide com nome de categoria)

function ProximosEventos({ minhas }: { minhas: Map<number, StatusInscricao> }) {
  const eventos = useDados(async () => ok(await supabase.rpc('listar_eventos_abertos')) as EventoPublico[], [])
  const [filtro, setFiltro] = useState<string | null>(null)
  const [visao, setVisao] = useState<'lista' | 'calendario'>('lista')
  const categorias = useMemo(
    () => [...new Set((eventos.dados ?? []).map((e) => e.categoria).filter((c): c is string => !!c))].sort(),
    [eventos.dados],
  )
  const nMinhas = (eventos.dados ?? []).filter((e) => minhas.has(e.id)).length
  const ativo = filtro === MINHAS && !nMinhas ? null : filtro // trocou de RA: o filtro some sozinho
  const lista = (eventos.dados ?? []).filter((e) => !ativo || (ativo === MINHAS ? minhas.has(e.id) : e.categoria === ativo))
  const chips: [string | null, string][] = [
    [null, 'Todas'],
    ...(nMinhas ? [[MINHAS, `Minhas inscrições (${nMinhas})`] as [string, string]] : []),
    ...(categorias.length > 1 ? categorias.map((c) => [c, c] as [string, string]) : []),
  ]

  return (
    <section id="eventos" className="scroll-mt-20">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-2xl font-bold tracking-tight">Próximos mutirões</h2>
        <div className="inline-flex rounded-lg border border-stone-300 bg-white p-0.5 text-sm" role="group" aria-label="Forma de exibir">
          {([['lista', 'Lista'], ['calendario', 'Calendário']] as const).map(([v, rot]) => (
            <button key={v} aria-pressed={visao === v} onClick={() => setVisao(v)}
              className={`rounded-md px-3 py-1 font-medium transition focus-visible:outline-2 focus-visible:outline-marca-600 ${visao === v ? 'bg-stone-900 text-white' : 'text-stone-600 hover:bg-stone-100'}`}>
              {rot}
            </button>
          ))}
        </div>
      </div>
      {chips.length > 1 && (
        <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filtrar eventos">
          {chips.map(([v, rot]) => (
            <button
              key={v ?? 'todas'}
              aria-pressed={ativo === v}
              onClick={() => setFiltro(v)}
              className={`rounded-full border px-3 py-1 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-marca-600 ${
                ativo === v ? 'border-marca-600 bg-marca-600 text-white' : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-100'
              }`}
            >
              {rot}
            </button>
          ))}
        </div>
      )}
      {eventos.carregando && !eventos.dados ? (
        <Carregando />
      ) : eventos.erro ? (
        <Aviso>{eventos.erro}</Aviso>
      ) : visao === 'calendario' ? (
        <Calendario eventos={lista} minhas={minhas} />
      ) : !lista.length ? (
        <Cartao><Vazio>Nenhum mutirão com inscrições no momento. Fique de olho na comunidade do WhatsApp!</Vazio></Cartao>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {lista.map((e) => <CartaoEvento key={e.id} e={e} minha={minhas.get(e.id)} />)}
        </div>
      )}
    </section>
  )
}

const partes = (iso: string) => {
  const d = new Date(iso)
  const f = (o: Intl.DateTimeFormatOptions) => d.toLocaleString('pt-BR', { timeZone: TZ, ...o })
  return { dia: f({ day: '2-digit' }), mes: f({ month: 'short' }).replace('.', ''), semana: f({ weekday: 'long' }), hora: f({ hour: '2-digit', minute: '2-digit' }) }
}

function CartaoEvento({ e, minha }: { e: EventoPublico; minha?: StatusInscricao }) {
  const abertas = e.status === 'inscricoes_abertas' && (!e.inscricoes_ate || new Date(e.inscricoes_ate).getTime() > Date.now())
  const lotado = e.vagas !== null && e.vagas_restantes === 0
  const p = partes(e.inicio)
  const ocupacao = e.vagas ? Math.round(((e.vagas - (e.vagas_restantes ?? 0)) / e.vagas) * 100) : 0

  return (
    <article className={`flex flex-col overflow-hidden rounded-xl border bg-white shadow-xs ${minha ? 'border-marca-600 ring-1 ring-marca-600' : 'border-stone-200'}`}>
      <div className="relative">
        <Banner categoria={e.categoria} />
        {minha && (
          <span className="absolute left-3 top-3 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-stone-900 shadow-sm">
            {minha === 'lista_espera' ? 'Você está na lista de espera' : '✓ Você está inscrito(a)'}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex gap-3">
          <div className="flex w-14 shrink-0 flex-col items-center rounded-lg bg-marca-50 py-1.5 text-marca-800" aria-hidden>
            <span className="text-xl font-bold leading-none">{p.dia}</span>
            <span className="text-xs font-medium uppercase">{p.mes}</span>
          </div>
          <div className="min-w-0">
            {e.categoria && <SeloCategoria nome={e.categoria} />}
            <h3 className="mt-1 font-semibold leading-snug">{e.titulo}</h3>
          </div>
        </div>
        <p className="mt-3 text-sm text-stone-600">
          <span className="sr-only">{fmtData(e.inicio)}, </span>
          <span className="capitalize">{p.semana}</span>, {p.hora} · {fmtHoras(e.horas)}
          {e.local && <><br />{e.local}</>}
        </p>
        {e.descricao && <p className="mt-2 line-clamp-2 whitespace-pre-line text-sm text-stone-500">{e.descricao}</p>}
        <Responsavel e={e} className="mt-2" />

        <div className="mt-auto pt-4">
          {e.vagas !== null && abertas && !minha && (
            <div className="mb-3">
              <div className="h-1.5 overflow-hidden rounded-full bg-stone-100">
                <div className={`h-full rounded-full ${lotado ? 'bg-amber-500' : 'bg-marca-600'}`} style={{ width: `${ocupacao}%` }} />
              </div>
              <p className="mt-1 text-xs text-stone-500">
                {lotado ? 'Vagas esgotadas: entre na lista de espera' : `${e.vagas_restantes} de ${e.vagas} vagas restantes`}
              </p>
            </div>
          )}
          {minha ? (
            <Link to="/consulta" className="text-sm font-medium text-marca-700 hover:underline">Ver minha inscrição ou cancelar →</Link>
          ) : abertas ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Link to={`/eventos/${e.id}`}>
                <Botao tabIndex={-1} variante={lotado ? 'secundario' : 'primario'}>{lotado ? 'Entrar na lista de espera' : 'Quero participar'}</Botao>
              </Link>
              {e.inscricoes_ate && <span className="text-xs text-stone-500">Inscrições até {fmtData(e.inscricoes_ate)}</span>}
            </div>
          ) : (
            <p className="text-sm font-medium text-stone-500">Inscrições encerradas</p>
          )}
        </div>
      </div>
    </article>
  )
}

// ---------------------------------------------------------------------------
// Como funciona
// ---------------------------------------------------------------------------
const PASSOS = [
  ['Inscreva-se', 'Escolha um mutirão acima e preencha a inscrição. Alunos da Unicamp usam o RA; a comunidade externa, o e-mail.'],
  ['Participe', 'No dia, a organização marca a sua presença. As horas do evento entram no seu saldo automaticamente.'],
  ['Valide suas horas', 'Consulte o saldo pelo RA e peça a validação das horas disponíveis. A resposta aparece na consulta.'],
]

function ComoFunciona() {
  return (
    <section aria-labelledby="como-funciona">
      <h2 id="como-funciona" className="mb-4 text-2xl font-bold tracking-tight">Como funciona</h2>
      <ol className="grid gap-4 sm:grid-cols-3">
        {PASSOS.map(([t, txt], i) => (
          <li key={t} className="rounded-xl border border-stone-200 bg-white p-4">
            <span className="flex size-8 items-center justify-center rounded-full bg-marca-600 text-sm font-bold text-white" aria-hidden>{i + 1}</span>
            <h3 className="mt-3 font-semibold">{t}</h3>
            <p className="mt-1 text-sm text-stone-600">{txt}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}

// ---------------------------------------------------------------------------
// Mutirões que já aconteceram (some se não houver ou se falhar)
// ---------------------------------------------------------------------------
function Realizados() {
  const d = useDados(async () => ok(await supabase.rpc('listar_eventos_realizados', { p_limite: 6 })) as EventoRealizado[], [])
  if (!d.dados?.length) return null
  return (
    <section aria-labelledby="realizados">
      <h2 id="realizados" className="mb-4 text-2xl font-bold tracking-tight">Mutirões que já aconteceram</h2>
      <ul className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        {d.dados.map((e) => (
          <li key={e.id} className="overflow-hidden rounded-xl border border-stone-200 bg-white">
            <Banner categoria={e.categoria} />
            <div className="p-3">
              <h3 className="text-sm font-semibold leading-snug">{e.titulo}</h3>
              <p className="mt-1 text-xs text-stone-500">
                {fmtData(e.inicio)}
                {e.presentes > 0 && <> · {e.presentes} voluntário{e.presentes === 1 ? '' : 's'}</>}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
