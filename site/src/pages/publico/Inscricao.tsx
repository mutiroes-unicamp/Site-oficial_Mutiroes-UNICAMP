import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { limparRa, raSalvo, raValido, salvarRa } from '../../lib/acesso'
import { fmtDataHora, fmtHoras } from '../../lib/formato'
import { msgErro, ok, supabase } from '../../lib/supabase'
import type { Curso, EventoPublico, MeuCadastro, TipoParticipante } from '../../lib/tipos'
import { useDados } from '../../lib/useDados'
import { Banner } from '../../banners'
import { Aviso, Botao, Campo, Cartao, Carregando, Entrada, Titulo } from '../../ui'
import { CamposCadastro, paraLinha, type DadosCadastro } from '../CamposCadastro'
import { camposFaltando, emLista, FormMeusDados } from '../MeusDados'
import { CamposPerguntas } from '../Perguntas'
import { Responsavel } from './Responsavel'

type Etapa = 'identificar' | 'formulario' | 'pronto'

export default function Inscricao() {
  const { id } = useParams()
  const d = useDados(async () => {
    const [evs, cursos] = await Promise.all([
      supabase.rpc('listar_eventos_abertos'),
      supabase.from('cursos').select('id, nome').order('nome'),
    ])
    return {
      evento: (ok(evs) as EventoPublico[]).find((e) => String(e.id) === id) ?? null,
      cursos: ok(cursos) as Curso[],
    }
  }, [id])

  const [etapa, setEtapa] = useState<Etapa>('identificar')
  const [tipo, setTipo] = useState<TipoParticipante>('aluno_unicamp')
  const [ra, setRa] = useState(raSalvo())
  const [email, setEmail] = useState('')
  const [conhecido, setConhecido] = useState<MeuCadastro | null>(null) // cadastro existente, já com o e-mail conferido
  const [revisando, setRevisando] = useState(false)
  const [cad, setCad] = useState<DadosCadastro>({
    nome: '', tipo: 'aluno_unicamp', ra: '', curso_id: '', ano_ingresso: '', celular: '', idade: '', genero: '', na_comunidade: '',
  })
  const [respostas, setRespostas] = useState<Record<string, string>>({})
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [resultado, setResultado] = useState<{ status: string; primeiro_nome: string } | null>(null)

  if (d.carregando && !d.dados) return <Carregando />
  if (d.erro) return <Aviso>{d.erro}</Aviso>
  const e = d.dados!.evento
  if (!e) {
    return (
      <Cartao>
        <p className="text-sm">Este evento não está com inscrições abertas. <Link className="text-marca-700 underline" to="/">Ver próximos eventos</Link></p>
      </Cartao>
    )
  }

  const raEnvio = tipo === 'aluno_unicamp' ? limparRa(ra) : ''

  async function identificar(ev: FormEvent) {
    ev.preventDefault()
    setErro(null)
    if (tipo === 'aluno_unicamp' && !raValido(ra)) return setErro('Digite um RA com 5 ou 6 dígitos.')
    setOcupado(true)
    const { data, error } = await supabase.rpc('meu_cadastro', { p_ra: raEnvio || null, p_email: email })
    setOcupado(false)
    if (error) return setErro(msgErro(error))
    if (raEnvio) salvarRa(raEnvio)
    setConhecido(data as MeuCadastro | null)
    setRevisando(!!data && camposFaltando(data as MeuCadastro).length > 0) // cadastro incompleto: já abre para completar
    setCad({ ...cad, tipo })
    setEtapa('formulario')
  }

  async function enviar(ev: FormEvent) {
    ev.preventDefault()
    setErro(null)
    setOcupado(true)
    const { data, error } = await supabase.rpc('inscrever_publico', {
      p_evento_id: e!.id,
      p_ra: raEnvio || null,
      p_email: email,
      p_dados: conhecido ? {} : paraLinha(cad),
      p_respostas: respostas,
    })
    setOcupado(false)
    if (error) return setErro(msgErro(error))
    setResultado(data as { status: string; primeiro_nome: string })
    setEtapa('pronto')
  }

  const faltando = conhecido ? camposFaltando(conhecido) : []
  const botaoInscrever = e.vagas_restantes === 0 ? 'Entrar na lista de espera' : 'Confirmar inscrição'

  return (
    <div className="mx-auto max-w-2xl">
      <Banner categoria={e.categoria} className="mb-5 max-h-48 rounded-xl" />
      <Titulo sub={<>{fmtDataHora(e.inicio)} · {fmtHoras(e.horas)}{e.local && <> · {e.local}</>}</>}>{e.titulo}</Titulo>
      {(e.descricao || e.responsavel_nome) && (
        <Cartao className="mb-6">
          {e.descricao && <p className="whitespace-pre-line text-sm text-stone-700">{e.descricao}</p>}
          <Responsavel e={e} className={e.descricao ? 'mt-3 border-t border-stone-100 pt-3 text-sm' : 'text-sm'} />
        </Cartao>
      )}

      {etapa === 'pronto' && resultado ? (
        <Cartao>
          {resultado.status === 'lista_espera' ? (
            <Aviso tom="amarelo">
              {resultado.primeiro_nome}, o evento está lotado: você entrou na <strong>lista de espera</strong> e será promovido(a)
              automaticamente se abrir uma vaga. Acompanhe pela consulta do seu RA.
            </Aviso>
          ) : (
            <Aviso tom="verde">Inscrição confirmada, {resultado.primeiro_nome}! Até lá. 🌱</Aviso>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            {raEnvio && <Link to="/consulta"><Botao>Ver minhas horas e inscrições</Botao></Link>}
            <Link to="/"><Botao variante="secundario">Voltar aos eventos</Botao></Link>
          </div>
        </Cartao>
      ) : etapa === 'identificar' ? (
        <Cartao titulo="Inscrição">
          <form onSubmit={identificar} className="space-y-4">
            <fieldset className="flex flex-wrap gap-4 text-sm">
              <legend className="mb-2 text-sm font-medium text-stone-700">Você é…</legend>
              <label className="flex items-center gap-2">
                <input type="radio" name="tipo" checked={tipo === 'aluno_unicamp'} onChange={() => setTipo('aluno_unicamp')} /> Aluno(a) da Unicamp
              </label>
              <label className="flex items-center gap-2">
                <input type="radio" name="tipo" checked={tipo === 'externo'} onChange={() => setTipo('externo')} /> Comunidade externa ou egresso(a)
              </label>
            </fieldset>
            {tipo === 'aluno_unicamp' && (
              <Campo rotulo="RA">
                <Entrada inputMode="numeric" required value={ra} onChange={(x) => setRa(limparRa(x.target.value))} placeholder="Ex.: 123456" />
              </Campo>
            )}
            <Campo rotulo="E-mail" dica="Se você já participou, use o mesmo e-mail de antes.">
              <Entrada type="email" required autoComplete="email" value={email} onChange={(x) => setEmail(x.target.value)} />
            </Campo>
            <Aviso>{erro}</Aviso>
            <Botao type="submit" carregando={ocupado}>Continuar</Botao>
          </form>
        </Cartao>
      ) : (
        <div className="space-y-6">
          {conhecido && (
            <Cartao
              titulo="Seus dados"
              acoes={!revisando && <Botao variante="fantasma" onClick={() => setRevisando(true)}>Atualizar meus dados</Botao>}
            >
              {faltando.length > 0 && (
                <div className="mb-4">
                  <Aviso tom="amarelo">
                    Seu cadastro está incompleto: falta informar <strong>{emLista(faltando)}</strong>. Complete abaixo antes de confirmar a
                    inscrição. Isso ajuda a organização a falar com você e a planejar os mutirões.
                  </Aviso>
                </div>
              )}
              {revisando ? (
                <FormMeusDados
                  ra={raEnvio} email={email} atual={conhecido}
                  aoSalvar={async (r) => {
                    setEmail(r.email)
                    // relê o cadastro para atualizar o que ainda falta
                    const { data } = await supabase.rpc('meu_cadastro', { p_ra: raEnvio || null, p_email: r.email })
                    if (data) setConhecido(data as MeuCadastro)
                  }}
                />
              ) : (
                <p className="text-sm text-stone-600">
                  Já temos seu cadastro{conhecido.egresso && ' (egresso, participa como comunidade externa)'}. Mudou de celular, de e-mail
                  ou já se formou? Atualize antes de confirmar.
                </p>
              )}
            </Cartao>
          )}
          <Cartao
            titulo={conhecido ? `Olá, ${conhecido.primeiro_nome}!` : tipo === 'externo' ? 'Seus dados' : 'Primeira vez no Mutirões? Complete seu cadastro'}
            acoes={<Botao variante="fantasma" onClick={() => { setEtapa('identificar'); setErro(null) }}>Voltar</Botao>}
          >
            <form onSubmit={enviar} className="space-y-5">
              {!conhecido && <CamposCadastro d={cad} set={setCad} cursos={d.dados!.cursos} podeEditarIdentidade mostrarIdentidade={false} />}
              {e.perguntas.length > 0 && (
                <div className={conhecido ? '' : 'border-t border-stone-100 pt-4'}>
                  <CamposPerguntas perguntas={e.perguntas} respostas={respostas} set={setRespostas} />
                </div>
              )}
              {conhecido && !e.perguntas.length && (
                <p className="text-sm text-stone-600">{faltando.length ? 'Depois de completar seus dados acima, é só confirmar.' : 'Tudo certo: é só confirmar.'}</p>
              )}
              <p className="text-xs text-stone-500">
                Seus dados são usados apenas pela organização do Mutirões para gerenciar inscrições, presenças e horas de extensão.
              </p>
              <Aviso>{erro}</Aviso>
              <Botao type="submit" carregando={ocupado}>{botaoInscrever}</Botao>
            </form>
          </Cartao>
        </div>
      )}
    </div>
  )
}
