import { useEffect, useState, type FormEvent } from 'react'
import { useAuth } from '../../auth'
import { msgErro, ok, supabase } from '../../lib/supabase'
import type { Organizador } from '../../lib/tipos'
import { useDados } from '../../lib/useDados'
import { Aviso, Botao, Campo, Cartao, Entrada, Titulo } from '../../ui'

export default function MinhaSenha() {
  return (
    <div className="mx-auto max-w-md space-y-6">
      <Titulo>Minha conta</Titulo>
      <MeuContato />
      <TrocarSenha />
    </div>
  )
}

/** Contato público: aparece no site nos eventos em que a pessoa é a responsável. */
function MeuContato() {
  const { organizador } = useAuth()
  const eu = useDados(
    async () => ok(await supabase.from('organizadores').select('telefone_contato, email_contato').eq('user_id', organizador!.user_id).single()) as
      Pick<Organizador, 'telefone_contato' | 'email_contato'>,
    [organizador?.user_id],
  )
  const [telefone, setTelefone] = useState('')
  const [email, setEmail] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [msg, setMsg] = useState<{ tom: 'verde' | 'vermelho'; texto: string } | null>(null)
  useEffect(() => {
    setTelefone(eu.dados?.telefone_contato ?? '')
    setEmail(eu.dados?.email_contato ?? '')
  }, [eu.dados])

  async function salvar(e: FormEvent) {
    e.preventDefault()
    setMsg(null)
    setOcupado(true)
    const { error } = await supabase.rpc('atualizar_meu_contato', { p_telefone: telefone, p_email: email })
    setOcupado(false)
    if (error) return setMsg({ tom: 'vermelho', texto: msgErro(error) })
    setMsg({ tom: 'verde', texto: 'Contato salvo.' })
  }

  return (
    <Cartao titulo="Contato para os participantes">
      <form onSubmit={salvar} className="space-y-4">
        <p className="text-sm text-stone-600">
          Aparece <strong>publicamente</strong> no site, nos eventos em que você for o(a) responsável. Deixe em branco o que não quiser mostrar.
        </p>
        <Campo rotulo="Telefone (WhatsApp)" dica="No site vira um link que abre o WhatsApp.">
          <Entrada type="tel" autoComplete="tel" placeholder="(19) 99999-9999" value={telefone} onChange={(e) => setTelefone(e.target.value)} disabled={eu.carregando} />
        </Campo>
        <Campo rotulo="E-mail">
          <Entrada type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} disabled={eu.carregando} />
        </Campo>
        {eu.erro && <Aviso>{eu.erro}</Aviso>}
        {msg && <Aviso tom={msg.tom}>{msg.texto}</Aviso>}
        <Botao type="submit" carregando={ocupado} disabled={eu.carregando}>Salvar contato</Botao>
      </form>
    </Cartao>
  )
}

function TrocarSenha() {
  const [senha, setSenha] = useState('')
  const [senha2, setSenha2] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [msg, setMsg] = useState<{ tom: 'verde' | 'vermelho'; texto: string } | null>(null)

  async function salvar(e: FormEvent) {
    e.preventDefault()
    setMsg(null)
    if (senha.length < 8) return setMsg({ tom: 'vermelho', texto: 'A senha precisa ter pelo menos 8 caracteres.' })
    if (senha !== senha2) return setMsg({ tom: 'vermelho', texto: 'As senhas não conferem.' })
    setOcupado(true)
    const { error } = await supabase.auth.updateUser({ password: senha })
    setOcupado(false)
    if (error) return setMsg({ tom: 'vermelho', texto: msgErro(error) })
    setSenha('')
    setSenha2('')
    setMsg({ tom: 'verde', texto: 'Senha alterada.' })
  }

  return (
    <Cartao titulo="Trocar minha senha">
      <form onSubmit={salvar} className="space-y-4">
        <Campo rotulo="Nova senha" dica="Mínimo de 8 caracteres.">
          <Entrada type="password" required autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} />
        </Campo>
        <Campo rotulo="Repita a nova senha">
          <Entrada type="password" required autoComplete="new-password" value={senha2} onChange={(e) => setSenha2(e.target.value)} />
        </Campo>
        {msg && <Aviso tom={msg.tom}>{msg.texto}</Aviso>}
        <Botao type="submit" carregando={ocupado}>Salvar nova senha</Botao>
      </form>
    </Cartao>
  )
}
