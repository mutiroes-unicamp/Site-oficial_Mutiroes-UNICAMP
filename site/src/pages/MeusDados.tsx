import { useState, type FormEvent } from 'react'
import { msgErro, ok, supabase } from '../lib/supabase'
import type { Curso, MeuCadastro } from '../lib/tipos'
import { useDados } from '../lib/useDados'
import { Aviso, Botao, Campo, Cartao, Entrada } from '../ui'
import { CamposCadastro, deMeuCadastro, paraLinha, type DadosCadastro } from './CamposCadastro'

/** Campos do cadastro ainda vazios (curso e ano de ingresso só contam para aluno da Unicamp). */
export function camposFaltando(m: MeuCadastro): string[] {
  const aluno = m.tipo === 'aluno_unicamp'
  return [
    !m.celular_final && 'celular',
    aluno && !m.curso_id && 'curso',
    aluno && !m.ano_ingresso && 'ano de ingresso',
    !m.tem_idade && 'idade',
    !m.tem_genero && 'gênero',
    m.na_comunidade === null && 'se está na comunidade do WhatsApp',
  ].filter((x): x is string => !!x)
}

/** "a, b e c" */
export const emLista = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} e ${xs[xs.length - 1]}`)

/** Revisão do próprio cadastro (já com o e-mail conferido). Campo vazio = mantém o atual. */
export function FormMeusDados({
  ra, email, atual, aoSalvar,
}: {
  ra: string
  email: string
  atual: MeuCadastro
  aoSalvar: (r: { email: string; egresso: boolean }) => void
}) {
  const cursos = useDados(async () => ok(await supabase.from('cursos').select('id, nome').order('nome')) as Curso[], [])
  const [d, setD] = useState<DadosCadastro>(() => deMeuCadastro(atual))
  const [novoEmail, setNovoEmail] = useState('')
  const [formado, setFormado] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [msg, setMsg] = useState<{ tom: 'verde' | 'vermelho'; texto: string } | null>(null)
  const podeSeFormar = atual.tipo === 'aluno_unicamp' && !atual.egresso

  async function salvar(e: FormEvent) {
    e.preventDefault()
    setMsg(null)
    setOcupado(true)
    const { data, error } = await supabase.rpc('atualizar_cadastro_publico', {
      p_ra: ra || null, p_email: email, p_dados: paraLinha(d), p_novo_email: novoEmail.trim() || null, p_egresso: formado,
    })
    setOcupado(false)
    if (error) return setMsg({ tom: 'vermelho', texto: msgErro(error) })
    const r = data as { email: string; egresso: boolean }
    setMsg({ tom: 'verde', texto: r.email !== email.trim().toLowerCase() ? `Dados salvos. A partir de agora, use ${r.email}.` : 'Dados salvos.' })
    setNovoEmail('')
    setFormado(false)
    aoSalvar(r)
  }

  return (
    <form onSubmit={salvar} className="space-y-5">
      {atual.egresso && (
        <Aviso tom="amarelo">Você está como egresso(a): participa como comunidade externa e não pode mais solicitar validação de horas.</Aviso>
      )}
      <CamposCadastro d={d} set={setD} cursos={cursos.dados ?? []} podeEditarIdentidade={false} mostrarIdentidade={false} atual={atual} />
      <Campo rotulo="Novo e-mail" dica="Preencha só se quiser trocar. O e-mail é o que confere que é você nas inscrições e pedidos.">
        <Entrada type="email" autoComplete="email" value={novoEmail} onChange={(e) => setNovoEmail(e.target.value)} />
      </Campo>
      {podeSeFormar && (
        <label className="flex items-start gap-2 rounded-lg border border-stone-200 p-3 text-sm">
          <input type="checkbox" className="mt-0.5" checked={formado} onChange={(e) => setFormado(e.target.checked)} />
          <span>
            <span className="font-medium">Já me formei</span>
            <span className="block text-xs text-stone-500">
              Você passa a participar como comunidade externa e <strong>não poderá mais solicitar validação de horas</strong>. Peça a
              validação das horas pendentes antes. Para desfazer, fale com a organização.
            </span>
          </span>
        </label>
      )}
      {msg && <Aviso tom={msg.tom}>{msg.texto}</Aviso>}
      <Botao type="submit" variante="secundario" carregando={ocupado}>Salvar meus dados</Botao>
    </form>
  )
}

/** Cartão "Meus dados" da consulta: pede o e-mail, depois mostra o formulário. */
export function MeusDados({ ra, aoSalvar }: { ra: string; aoSalvar: () => void }) {
  const [aberto, setAberto] = useState(false)
  const [email, setEmail] = useState('')
  const [atual, setAtual] = useState<MeuCadastro | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)

  async function conferir(e: FormEvent) {
    e.preventDefault()
    setErro(null)
    setOcupado(true)
    const { data, error } = await supabase.rpc('meu_cadastro', { p_ra: ra, p_email: email })
    setOcupado(false)
    if (error) return setErro(msgErro(error))
    if (!data) return setErro('Cadastro não encontrado para este RA.')
    setAtual(data as MeuCadastro)
  }

  return (
    <Cartao titulo="Meus dados">
      {!aberto ? (
        <>
          <p className="text-sm text-stone-600">Mudou de celular ou de e-mail, ou já se formou? Atualize seu cadastro.</p>
          <Botao variante="secundario" className="mt-3 w-full" onClick={() => setAberto(true)}>Atualizar meus dados</Botao>
        </>
      ) : !atual ? (
        <form onSubmit={conferir} className="space-y-3">
          <Campo rotulo="Confirme seu e-mail cadastrado" dica="Para garantir que é você.">
            <Entrada type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Campo>
          <Aviso>{erro}</Aviso>
          <div className="flex gap-2">
            <Botao type="submit" carregando={ocupado}>Continuar</Botao>
            <Botao type="button" variante="fantasma" onClick={() => setAberto(false)}>Voltar</Botao>
          </div>
        </form>
      ) : (
        <FormMeusDados
          ra={ra} email={email} atual={atual}
          aoSalvar={(r) => { setEmail(r.email); setAtual({ ...atual, egresso: r.egresso, tipo: r.egresso ? 'externo' : atual.tipo }); aoSalvar() }}
        />
      )}
    </Cartao>
  )
}
