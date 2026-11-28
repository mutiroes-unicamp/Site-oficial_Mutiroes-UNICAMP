import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router'
import { carregarCategorias } from '../../lib/admin'
import { deInputLocal, paraInputLocal, ROTULO_EVENTO } from '../../lib/formato'
import { msgErro, ok, supabase } from '../../lib/supabase'
import type { Categoria, Evento, Organizador, Pergunta, StatusEvento } from '../../lib/tipos'
import { useDados } from '../../lib/useDados'
import { useAuth } from '../../auth'
import { BannerVisual } from '../../banners'
import { EditorPerguntas, limparPerguntas } from './EditorPerguntas'
import { AreaTexto, Aviso, Botao, Campo, Cartao, Carregando, Entrada, Selecao, Titulo } from '../../ui'

interface Form {
  titulo: string; descricao: string; categoria_id: string; local: string; inicio: string; horas: string
  vagas: string; inscricoes_ate: string; status: StatusEvento; edicao: string; observacoes: string; perguntas: Pergunta[]
  responsavel_id: string
}

const VAZIO: Form = {
  titulo: '', descricao: '', categoria_id: '', local: '', inicio: '', horas: '', vagas: '', inscricoes_ate: '',
  status: 'planejado', edicao: '', observacoes: '', perguntas: [], responsavel_id: '',
}

export default function EventoForm() {
  const { id } = useParams()
  const nav = useNavigate()
  const editando = Boolean(id)
  const cats = useDados(carregarCategorias, [])
  const equipe = useDados(
    async () => ok(await supabase.from('organizadores').select('user_id, nome, telefone_contato, email_contato').order('nome')) as
      Pick<Organizador, 'user_id' | 'nome' | 'telefone_contato' | 'email_contato'>[],
    [],
  )
  const { organizador } = useAuth()
  // evento novo: a edição vem preenchida com a próxima depois da maior já cadastrada ("69ª Edição" -> "70ª Edição")
  const ultimaEdicao = useDados(async () => {
    if (editando) return null
    const eds = ok(await supabase.from('eventos').select('edicao').not('edicao', 'is', null)) as { edicao: string }[]
    return Math.max(0, ...eds.map((x) => Number.parseInt(x.edicao, 10) || 0))
  }, [editando])
  const ev = useDados(
    async () => (id ? (ok(await supabase.from('eventos').select('*').eq('id', id).single()) as Evento) : null),
    [id],
  )
  // evento novo: quem cria já vem como responsável
  const [f, setF] = useState<Form>(() => ({ ...VAZIO, responsavel_id: organizador?.user_id ?? '' }))
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    const n = ultimaEdicao.dados
    if (n !== null) setF((a) => (a.edicao ? a : { ...a, edicao: `${n + 1}ª Edição` }))
  }, [ultimaEdicao.dados])

  useEffect(() => {
    const e = ev.dados
    if (!e) return
    setF({
      titulo: e.titulo, descricao: e.descricao ?? '', categoria_id: e.categoria_id?.toString() ?? '', local: e.local ?? '',
      inicio: paraInputLocal(e.inicio), horas: String(e.horas), vagas: e.vagas?.toString() ?? '',
      inscricoes_ate: paraInputLocal(e.inscricoes_ate), status: e.status, edicao: e.edicao ?? '',
      observacoes: e.observacoes ?? '', perguntas: e.perguntas ?? [], responsavel_id: e.responsavel_id ?? '',
    })
  }, [ev.dados])

  if (cats.carregando || ev.carregando || equipe.carregando) return <Carregando />
  if (ev.erro) return <Aviso>{ev.erro}</Aviso>

  const up = (k: keyof Form) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const cat = (cats.dados ?? []).find((c) => String(c.id) === f.categoria_id) ?? null

  function aplicarPadrao(c: Categoria) {
    if (f.perguntas.length && !confirm(`Trocar as perguntas atuais pelas perguntas padrão de ${c.nome}?`)) return
    setF({ ...f, perguntas: structuredClone(c.perguntas) })
  }
  // Evento novo: ao escolher a categoria, o formulário vem com as perguntas padrão dela,
  // desde que ainda não haja perguntas ou elas sejam exatamente o padrão da categoria anterior
  function mudarCategoria(e: { target: { value: string } }) {
    const nova = (cats.dados ?? []).find((c) => String(c.id) === e.target.value)
    const intocado = !f.perguntas.length || JSON.stringify(f.perguntas) === JSON.stringify(cat?.perguntas ?? [])
    const perguntas = !editando && intocado ? structuredClone(nova?.perguntas ?? []) : f.perguntas
    // descrição: mesma regra (vazia ou ainda igual ao padrão da categoria anterior)
    const descIntocada = !f.descricao.trim() || f.descricao === (cat?.descricao ?? '')
    const descricao = !editando && descIntocada ? nova?.descricao ?? '' : f.descricao
    setF({ ...f, categoria_id: e.target.value, perguntas, descricao })
  }

  async function salvar(e: FormEvent) {
    e.preventDefault()
    setErro(null)
    const perguntas = limparPerguntas(f.perguntas)
    if (typeof perguntas === 'string') return setErro(perguntas)
    const linha = {
      titulo: f.titulo.trim(), descricao: f.descricao.trim() || null, categoria_id: f.categoria_id ? Number(f.categoria_id) : null,
      local: f.local.trim() || null, inicio: deInputLocal(f.inicio), horas: Number(f.horas.replace(',', '.')),
      vagas: f.vagas ? Number(f.vagas) : null, inscricoes_ate: deInputLocal(f.inscricoes_ate), status: f.status,
      edicao: f.edicao.trim() || null, observacoes: f.observacoes.trim() || null, perguntas,
      responsavel_id: f.responsavel_id || null,
    }
    setOcupado(true)
    const r = editando
      ? await supabase.from('eventos').update(linha).eq('id', id!).select('id').single()
      : await supabase.from('eventos').insert(linha).select('id').single()
    setOcupado(false)
    if (r.error) return setErro(msgErro(r.error))
    nav(`/admin/eventos/${(r.data as { id: number }).id}`)
  }

  return (
    <div className="mx-auto max-w-3xl">
      <Titulo sub="Os alunos se inscrevem pelo site quando o status estiver em “Inscrições abertas”.">
        {editando ? 'Editar evento' : 'Novo evento'}
      </Titulo>
      <form onSubmit={salvar} className="space-y-6">
        <Cartao titulo="Informações">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><Campo rotulo="Título *"><Entrada required value={f.titulo} onChange={up('titulo')} placeholder="Ex.: Agrofloresta 16" /></Campo></div>
            <Campo rotulo="Categoria">
              <Selecao value={f.categoria_id} onChange={mudarCategoria}>
                <option value="">—</option>
                {(cats.dados ?? []).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
              </Selecao>
            </Campo>
            <Campo rotulo="Edição" dica={!editando && ultimaEdicao.dados ? `Preenchida com a próxima depois da ${ultimaEdicao.dados}ª. Ajuste se precisar.` : 'Ex.: 69ª Edição'}><Entrada value={f.edicao} onChange={up('edicao')} /></Campo>
            <div className="sm:col-span-2">
              <span className="mb-1 block text-sm font-medium text-stone-700">Banner (definido pela categoria, em Categorias)</span>
              <BannerVisual cor={cat?.cor ?? 'vermelho'} icone={cat?.icone ?? 'coracao'} rotulo={cat?.nome ?? null} className="max-w-sm rounded-lg" />
            </div>
            <div className="sm:col-span-2">
              <Campo
                rotulo="Responsável"
                dica={(() => {
                  const o = (equipe.dados ?? []).find((x) => x.user_id === f.responsavel_id)
                  if (!o) return 'Nome, telefone e e-mail do responsável aparecem no site para quem quiser tirar dúvidas.'
                  const contato = [o.telefone_contato, o.email_contato].filter(Boolean).join(' · ')
                  return contato ? `Aparece no site: ${contato}` : `${o.nome.split(' ')[0]} ainda não cadastrou telefone/e-mail em "Minha conta"; no site aparece só o nome.`
                })()}
              >
                <Selecao value={f.responsavel_id} onChange={up('responsavel_id')}>
                  <option value="">— Sem responsável —</option>
                  {(equipe.dados ?? []).map((o) => <option key={o.user_id} value={o.user_id}>{o.nome}</option>)}
                </Selecao>
              </Campo>
            </div>
            <div className="sm:col-span-2"><Campo rotulo="Local"><Entrada value={f.local} onChange={up('local')} /></Campo></div>
            <Campo rotulo="Início *"><Entrada type="datetime-local" required value={f.inicio} onChange={up('inicio')} /></Campo>
            <Campo rotulo="Horas de extensão *"><Entrada type="number" required min={0.5} step={0.5} value={f.horas} onChange={up('horas')} /></Campo>
            <Campo rotulo="Vagas" dica="Vazio = sem limite. Excedentes vão para a lista de espera."><Entrada type="number" min={1} value={f.vagas} onChange={up('vagas')} /></Campo>
            <Campo rotulo="Inscrições até" dica="Opcional"><Entrada type="datetime-local" value={f.inscricoes_ate} onChange={up('inscricoes_ate')} /></Campo>
            <Campo rotulo="Status">
              <Selecao value={f.status} onChange={up('status')}>
                {Object.entries(ROTULO_EVENTO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Selecao>
            </Campo>
            <div className="sm:col-span-2"><Campo rotulo="Descrição (aparece para os alunos)" dica="A 1ª linha é o resumo (vem do padrão da categoria). Só o que o título, a categoria e o local ainda não dizem: normalmente a ONG/parceiro ou o motivo. Ex.: “ONG Aliança do Bem”, “Separação de tampinhas”. Recomendações (o que levar etc.) vão nas linhas de baixo."><AreaTexto rows={4} value={f.descricao} onChange={up('descricao')} placeholder="ONG Aliança do Bem&#10;&#10;Recomendação: leve água e repelente." /></Campo></div>
            <div className="sm:col-span-2"><Campo rotulo="Observações internas (só a organização vê)"><AreaTexto rows={2} value={f.observacoes} onChange={up('observacoes')} /></Campo></div>
          </div>
        </Cartao>

        <EditorPerguntas
          perguntas={f.perguntas}
          set={(perguntas) => setF({ ...f, perguntas })}
          explicacao="Nome, e-mail, RA e curso já vêm do cadastro do aluno. Adicione aqui só as perguntas específicas deste evento."
          extra={cat && cat.perguntas.length > 0 && (
            <Botao type="button" variante="secundario" onClick={() => aplicarPadrao(cat)}>Usar padrão de {cat.nome}</Botao>
          )}
        />

        <Aviso>{erro}</Aviso>
        <div className="flex gap-2">
          <Botao type="submit" carregando={ocupado}>{editando ? 'Salvar alterações' : 'Criar evento'}</Botao>
          <Botao type="button" variante="fantasma" onClick={() => nav(-1)}>Cancelar</Botao>
        </div>
      </form>
    </div>
  )
}
