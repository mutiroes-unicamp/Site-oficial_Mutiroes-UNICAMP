import { useEffect, useState, type ReactNode } from 'react'
import { ok, supabase } from './lib/supabase'
import type { Categoria, CorBanner, IconeBanner } from './lib/tipos'
import { Selo } from './ui'

/** Banners padrão por categoria: cor + ícone configurados na aba Categorias, sem upload de imagem. */

export const CORES: Record<CorBanner, { rotulo: string; fundo: string; texto: string; amostra: string }> = {
  amarelo: { rotulo: 'Amarelo', fundo: 'from-amber-300 to-amber-500', texto: 'text-amber-950', amostra: 'bg-amber-400' },
  azul: { rotulo: 'Azul', fundo: 'from-sky-500 to-blue-700', texto: 'text-white', amostra: 'bg-blue-600' },
  verde: { rotulo: 'Verde', fundo: 'from-marca-600 to-marca-800', texto: 'text-white', amostra: 'bg-marca-600' },
  vermelho: { rotulo: 'Vermelho', fundo: 'from-red-500 to-rose-700', texto: 'text-white', amostra: 'bg-red-600' },
  roxo: { rotulo: 'Roxo', fundo: 'from-purple-900 to-purple-900', texto: 'text-white', amostra: 'bg-purple-900' },
  laranja: { rotulo: 'Laranja', fundo: 'from-orange-400 to-orange-600', texto: 'text-white', amostra: 'bg-orange-500' },
}

const tracos = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

export const ICONES: Record<IconeBanner, { rotulo: string; svg: ReactNode }> = {
  pata: {
    rotulo: 'Pata',
    svg: (
      <g fill="currentColor">
        <ellipse cx="12" cy="16.5" rx="5" ry="4" />
        <ellipse cx="5.5" cy="10" rx="2.2" ry="2.8" />
        <ellipse cx="9.5" cy="6" rx="2.2" ry="2.8" />
        <ellipse cx="14.5" cy="6" rx="2.2" ry="2.8" />
        <ellipse cx="18.5" cy="10" rx="2.2" ry="2.8" />
      </g>
    ),
  },
  lixeira: {
    rotulo: 'Lixeira',
    svg: <g {...tracos}><path d="M4 7h16" /><path d="M9 7V4.5h6V7" /><path d="M6 7l1 13h10l1-13" /><path d="M10 11v5M14 11v5" /></g>,
  },
  broto: {
    rotulo: 'Broto',
    svg: (
      <g {...tracos}>
        <path d="M12 21v-9" />
        <path d="M12 12c0-4 3-6.5 7.5-6.5 0 4.5-3 6.5-7.5 6.5z" />
        <path d="M12 14.5c0-3.2-2.5-5.2-6.5-5.2 0 3.7 2.5 5.2 6.5 5.2z" />
        <path d="M7 21h10" />
      </g>
    ),
  },
  coracao: {
    rotulo: 'Coração',
    svg: <path fill="currentColor" d="M12 20.5s-7.5-4.6-7.5-10.1A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.8c0 5.5-7.5 10.1-7.5 10.1z" />,
  },
  arvore: {
    rotulo: 'Árvore',
    svg: <g {...tracos}><path d="M12 21v-6" /><path d="M12 3l6 8h-3l4 5H5l4-5H6z" /></g>,
  },
  gota: {
    rotulo: 'Gota',
    svg: <path fill="currentColor" d="M12 2.5s-6.5 7.4-6.5 12a6.5 6.5 0 0 0 13 0c0-4.6-6.5-12-6.5-12z" />,
  },
  estrela: {
    rotulo: 'Estrela',
    svg: <path fill="currentColor" d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3-4.6-4.4 6.3-.9z" />,
  },
  livro: {
    rotulo: 'Livro',
    svg: <g {...tracos}><path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5z" /><path d="M12 6.5v13" /></g>,
  },
}

/** Faixa 16:9 com a cor e o ícone escolhidos. Sem cor = neutro (carregando). */
export function BannerVisual({
  cor, icone, rotulo, className = '',
}: { cor: CorBanner | null; icone: IconeBanner | null; rotulo: string | null; className?: string }) {
  const c = cor ? CORES[cor] : { fundo: 'from-stone-200 to-stone-300', texto: 'text-stone-600' }
  const svg = icone ? ICONES[icone].svg : null
  return (
    <div className={`relative flex aspect-[16/9] w-full items-end overflow-hidden bg-gradient-to-br p-3 ${c.fundo} ${c.texto} ${className}`} aria-hidden>
      {svg && <svg viewBox="0 0 24 24" className="absolute -right-4 -top-3 size-36 rotate-12 opacity-25">{svg}</svg>}
      {svg && <svg viewBox="0 0 24 24" className="absolute left-[38%] top-3 size-10 -rotate-12 opacity-15">{svg}</svg>}
      {rotulo && <span className="relative text-sm font-semibold">{rotulo}</span>}
    </div>
  )
}

// Categorias lidas uma vez por carregamento da página e compartilhadas por todos os banners.
let cache: Promise<Categoria[]> | null = null
export function invalidarCategorias() {
  cache = null
}
export function useCategorias() {
  const [cats, setCats] = useState<Categoria[] | null>(null)
  useEffect(() => {
    let vivo = true
    cache ??= Promise.resolve(supabase.from('categorias_evento').select('id, nome, cor, icone, perguntas, descricao').order('nome'))
      .then((r) => ok(r) as Categoria[])
    cache.then((c) => vivo && setCats(c)).catch(() => { cache = null; if (vivo) setCats([]) })
    return () => { vivo = false }
  }, [])
  return cats
}

const PADRAO = { cor: 'vermelho', icone: 'coracao' } as const

/** Banner de um evento pelo nome da categoria (como vem das RPCs públicas). */
export function Banner({ categoria, className }: { categoria: string | null | undefined; className?: string }) {
  const cats = useCategorias()
  const c = cats?.find((x) => x.nome === categoria) ?? (cats ? PADRAO : null)
  return <BannerVisual cor={c?.cor ?? null} icone={c?.icone ?? null} rotulo={categoria ?? null} className={className} />
}

export function SeloCategoria({ nome }: { nome: string }) {
  const cats = useCategorias()
  return <Selo tom={cats?.find((x) => x.nome === nome)?.cor ?? 'cinza'}>{nome}</Selo>
}
