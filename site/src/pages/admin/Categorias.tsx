import { useState, type FormEvent } from 'react'
import { BannerVisual, CORES, ICONES, invalidarCategorias } from '../../banners'
import { carregarCategorias } from '../../lib/admin'
import { msgErro, supabase } from '../../lib/supabase'
import type { Categoria, CorBanner, IconeBanner } from '../../lib/tipos'
import { useDados } from '../../lib/useDados'
import { AreaTexto, Aviso, Botao, Campo, Cartao, Carregando, Entrada, Titulo, Vazio } from '../../ui'
import { EditorPerguntas, limparPerguntas } from './EditorPerguntas'

type Rascunho = Omit<Categoria, 'id'> & { id: number | null }
const NOVA: Rascunho = { id: null, nome: '', cor: 'vermelho', icone: 'coracao', perguntas: [], descricao: null }

export default function Categorias() {
  const lista = useDados(carregarCategorias, [])
  const [aberta, setAberta] = useState<Rascunho | null>(null)

  if (lista.carregando && !lista.dados) return <Carregando />
  if (lista.erro) return <Aviso>{lista.erro}</Aviso>

  const fechar = (mudou: boolean) => {
    setAberta(null)
    if (mudou) { invalidarCategorias(); void lista.recarregar() }
  }

  return (
    <div className="mx-auto max-w-4xl">
      <Titulo
        sub="Cada categoria é um modelo: define o banner dos eventos e as perguntas que já vêm no formulário de inscrição."
        acoes={!aberta && <Botao onClick={() => setAberta({ ...NOVA })}>Nova categoria</Botao>}
      >
        Categorias
      </Titulo>

      {aberta ? (
        <EditarCategoria inicial={aberta} aoFechar={fechar} />
      ) : !lista.dados?.length ? (
        <Cartao><Vazio>Nenhuma categoria ainda.</Vazio></Cartao>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {lista.dados.map((c) => (
            <li key={c.id}>
              <button
                onClick={() => setAberta(structuredClone(c))}
                className="block w-full overflow-hidden rounded-xl border border-stone-200 bg-white text-left shadow-xs transition hover:border-stone-300 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca-600"
              >
                <BannerVisual cor={c.cor} icone={c.icone} rotulo={null} />
                <span className="flex items-center justify-between gap-2 p-3">
                  <span>
                    <span className="block font-semibold">{c.nome}</span>
                    <span className="text-xs text-stone-500">
                      {c.perguntas.length ? `${c.perguntas.length} pergunta${c.perguntas.length === 1 ? '' : 's'} padrão` : 'Sem perguntas padrão'}
                    </span>
                  </span>
                  <span className="text-sm font-medium text-marca-700">Editar</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function EditarCategoria({ inicial, aoFechar }: { inicial: Rascunho; aoFechar: (mudou: boolean) => void }) {
  const [c, setC] = useState<Rascunho>(inicial)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function salvar(e: FormEvent) {
    e.preventDefault()
    setErro(null)
    const perguntas = limparPerguntas(c.perguntas)
    if (typeof perguntas === 'string') return setErro(perguntas)
    const linha = { nome: c.nome.trim(), cor: c.cor, icone: c.icone, perguntas, descricao: c.descricao?.trim() || null }
    setOcupado(true)
    const { error } = c.id
      ? await supabase.from('categorias_evento').update(linha).eq('id', c.id)
      : await supabase.from('categorias_evento').insert(linha)
    setOcupado(false)
    if (error) return setErro(error.code === '23505' ? 'Já existe uma categoria com esse nome.' : msgErro(error))
    aoFechar(true)
  }

  async function excluir() {
    if (!c.id || !confirm(`Excluir a categoria ${inicial.nome}?`)) return
    setErro(null)
    setOcupado(true)
    const { error } = await supabase.from('categorias_evento').delete().eq('id', c.id)
    setOcupado(false)
    if (error) {
      return setErro(error.code === '23503' ? 'Há eventos nesta categoria. Mude a categoria deles antes de excluir.' : msgErro(error))
    }
    aoFechar(true)
  }

  return (
    <form onSubmit={salvar} className="space-y-6">
      <Cartao titulo={c.id ? `Editar ${inicial.nome}` : 'Nova categoria'}>
        <div className="grid gap-5 md:grid-cols-[1fr_18rem]">
          <div className="space-y-5">
            <Campo rotulo="Nome *">
              <Entrada required value={c.nome} onChange={(e) => setC({ ...c, nome: e.target.value })} placeholder="Ex.: Coleta de lixo" />
            </Campo>
            <Campo rotulo="Descrição padrão" dica="Entra em todo evento novo desta categoria. Só o que o título, a categoria e o local ainda não dizem: normalmente a ONG/parceiro ou o motivo. Ex.: “ONG Aliança do Bem”, “Separação de tampinhas”.">
              <AreaTexto rows={2} value={c.descricao ?? ''} onChange={(e) => setC({ ...c, descricao: e.target.value })} />
            </Campo>
            <fieldset>
              <legend className="mb-2 text-sm font-medium text-stone-700">Cor do banner</legend>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(CORES) as CorBanner[]).map((k) => (
                  <label key={k} className="cursor-pointer">
                    <input type="radio" name="cor" value={k} checked={c.cor === k} onChange={() => setC({ ...c, cor: k })} className="peer sr-only" />
                    <span className="flex items-center gap-2 rounded-full border border-stone-300 bg-white py-1 pl-1 pr-3 text-sm peer-checked:border-stone-900 peer-checked:ring-2 peer-checked:ring-stone-900/15 peer-focus-visible:outline-2 peer-focus-visible:outline-marca-600">
                      <span className={`size-5 rounded-full ${CORES[k].amostra}`} aria-hidden />
                      {CORES[k].rotulo}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="mb-2 text-sm font-medium text-stone-700">Ícone</legend>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(ICONES) as IconeBanner[]).map((k) => (
                  <label key={k} className="cursor-pointer" title={ICONES[k].rotulo}>
                    <input type="radio" name="icone" value={k} checked={c.icone === k} onChange={() => setC({ ...c, icone: k })} className="peer sr-only" />
                    <span className="flex flex-col items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs text-stone-600 peer-checked:border-stone-900 peer-checked:text-stone-900 peer-checked:ring-2 peer-checked:ring-stone-900/15 peer-focus-visible:outline-2 peer-focus-visible:outline-marca-600">
                      <svg viewBox="0 0 24 24" className="size-6" aria-hidden>{ICONES[k].svg}</svg>
                      {ICONES[k].rotulo}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
          <div>
            <span className="mb-2 block text-sm font-medium text-stone-700">Prévia</span>
            <BannerVisual cor={c.cor} icone={c.icone} rotulo={c.nome.trim() || 'Nome da categoria'} className="rounded-lg" />
            <p className="mt-2 text-xs text-stone-500">É assim que os eventos desta categoria aparecem no site.</p>
          </div>
        </div>
      </Cartao>

      <EditorPerguntas
        titulo="Perguntas padrão do formulário"
        perguntas={c.perguntas}
        set={(perguntas) => setC({ ...c, perguntas })}
        explicacao="Entram automaticamente em todo evento novo desta categoria, e podem ser ajustadas em cada evento. Mudar aqui não altera eventos já criados."
      />

      <Aviso>{erro}</Aviso>
      <div className="flex flex-wrap gap-2">
        <Botao type="submit" carregando={ocupado}>{c.id ? 'Salvar categoria' : 'Criar categoria'}</Botao>
        <Botao type="button" variante="fantasma" onClick={() => aoFechar(false)}>Cancelar</Botao>
        {c.id && <Botao type="button" variante="perigo" className="ml-auto" disabled={ocupado} onClick={excluir}>Excluir</Botao>}
      </div>
    </form>
  )
}
