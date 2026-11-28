import type { Curso, MeuCadastro, TipoParticipante } from '../lib/tipos'
import { Campo, Entrada, Selecao } from '../ui'

/** Egresso é gravado como tipo 'externo' + egresso = true (mantém o RA). */
export type Vinculo = TipoParticipante | 'egresso'

export interface DadosCadastro {
  nome: string
  tipo: Vinculo
  ra: string
  curso_id: string
  ano_ingresso: string
  celular: string
  idade: string
  genero: string
  na_comunidade: string // '' | 'sim' | 'nao'
}

export const GENEROS = ['Feminino', 'Masculino', 'Não binário', 'Prefiro não informar']

export function paraLinha(d: DadosCadastro) {
  const n = (v: string) => (v.trim() === '' ? null : Number(v))
  return {
    nome: d.nome.trim().replace(/\s+/g, ' '),
    curso_id: n(d.curso_id),
    ano_ingresso: n(d.ano_ingresso),
    celular: d.celular.trim() || null,
    idade: n(d.idade),
    genero: d.genero || null,
    na_comunidade: d.na_comunidade === '' ? null : d.na_comunidade === 'sim',
  }
}

export function deParticipante(p: {
  nome: string; tipo: TipoParticipante; egresso: boolean; ra: string | null; curso_id: number | null; ano_ingresso: number | null
  celular: string | null; idade: number | null; genero: string | null; na_comunidade: boolean | null
}): DadosCadastro {
  return {
    nome: p.nome, tipo: p.egresso ? 'egresso' : p.tipo, ra: p.ra ?? '', curso_id: p.curso_id?.toString() ?? '',
    ano_ingresso: p.ano_ingresso?.toString() ?? '', celular: p.celular ?? '', idade: p.idade?.toString() ?? '',
    genero: p.genero ?? '', na_comunidade: p.na_comunidade === null ? '' : p.na_comunidade ? 'sim' : 'nao',
  }
}

/** Dados atuais como ponto de partida para quem revisa o próprio cadastro (campos sensíveis vêm vazios). */
export function deMeuCadastro(m: MeuCadastro): DadosCadastro {
  return {
    nome: '', tipo: m.egresso ? 'egresso' : m.tipo, ra: '', curso_id: m.curso_id?.toString() ?? '',
    ano_ingresso: m.ano_ingresso?.toString() ?? '', celular: '', idade: '', genero: '',
    na_comunidade: m.na_comunidade === null ? '' : m.na_comunidade ? 'sim' : 'nao',
  }
}

/** Campos comuns ao autocadastro, à edição pelo aluno e à edição pela organização. */
export function CamposCadastro({
  d, set, cursos, podeEditarIdentidade, mostrarIdentidade = true, atual,
}: {
  d: DadosCadastro
  set: (d: DadosCadastro) => void
  cursos: Curso[]
  podeEditarIdentidade: boolean
  /** false: vínculo e RA ficam fora (a inscrição pública pede antes) */
  mostrarIdentidade?: boolean
  /** a própria pessoa revisando: campo vazio = mantém o que já está cadastrado */
  atual?: MeuCadastro
}) {
  const manter = (tem: boolean, texto = 'Já informado. Preencha só se quiser alterar.') => (atual && tem ? texto : undefined)
  const up = (k: keyof DadosCadastro) => (e: { target: { value: string } }) => set({ ...d, [k]: e.target.value })
  const ano = new Date().getFullYear()
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <Campo rotulo="Nome completo" dica={manter(true, `Cadastrado como ${atual?.primeiro_nome}… Preencha só para corrigir.`)}>
          <Entrada required={!atual} value={d.nome} onChange={up('nome')} autoComplete="name" />
        </Campo>
      </div>
      {mostrarIdentidade && <Campo rotulo="Vínculo">
        <Selecao value={d.tipo} onChange={up('tipo')} disabled={!podeEditarIdentidade}>
          <option value="aluno_unicamp">Aluno(a) da Unicamp</option>
          <option value="egresso">Egresso(a) da Unicamp (conta como comunidade externa)</option>
          <option value="externo">Comunidade externa</option>
        </Selecao>
      </Campo>}
      {mostrarIdentidade && d.tipo !== 'externo' && (
        <Campo rotulo="RA" dica={podeEditarIdentidade ? undefined : 'Para corrigir o RA, fale com a organização.'}>
          <Entrada
            required={d.tipo === 'aluno_unicamp'} inputMode="numeric" pattern="\d{5,6}" title="5 ou 6 dígitos" value={d.ra}
            onChange={up('ra')} disabled={!podeEditarIdentidade}
          />
        </Campo>
      )}
      {d.tipo !== 'externo' && (
        <>
          <Campo rotulo="Curso">
            <Selecao value={d.curso_id} onChange={up('curso_id')}>
              <option value="">—</option>
              {cursos.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </Selecao>
          </Campo>
          <Campo rotulo="Ano de ingresso">
            <Entrada type="number" min={1966} max={ano + 1} value={d.ano_ingresso} onChange={up('ano_ingresso')} />
          </Campo>
        </>
      )}
      <Campo rotulo="Celular (WhatsApp)" dica={manter(!!atual?.celular_final, `Atual termina em ${atual?.celular_final}. Preencha só se mudou.`)}>
        <Entrada type="tel" autoComplete="tel" value={d.celular} onChange={up('celular')} placeholder="(19) 99999-9999" />
      </Campo>
      <Campo rotulo="Idade" dica={manter(!!atual?.tem_idade)}>
        <Entrada type="number" min={10} max={120} value={d.idade} onChange={up('idade')} />
      </Campo>
      <Campo rotulo="Gênero" dica={manter(!!atual?.tem_genero)}>
        <Selecao value={d.genero} onChange={up('genero')}>
          <option value="">—</option>
          {GENEROS.map((g) => <option key={g}>{g}</option>)}
          {d.genero && !GENEROS.includes(d.genero) && <option>{d.genero}</option>}
        </Selecao>
      </Campo>
      <Campo rotulo="Está na comunidade do WhatsApp?">
        <Selecao value={d.na_comunidade} onChange={up('na_comunidade')}>
          <option value="">—</option>
          <option value="sim">Sim</option>
          <option value="nao">Não</option>
        </Selecao>
      </Campo>
    </div>
  )
}
