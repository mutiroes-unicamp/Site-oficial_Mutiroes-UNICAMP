// Espelha supabase/migrations/*.sql. Atualize junto com o esquema.

export type TipoParticipante = 'aluno_unicamp' | 'externo'
export type StatusEvento = 'planejado' | 'inscricoes_abertas' | 'inscricoes_encerradas' | 'realizado' | 'cancelado'
export type StatusInscricao = 'inscrito' | 'lista_espera' | 'sem_vaga' | 'presente' | 'ausente' | 'cancelada'
export type StatusSolicitacao = 'pendente' | 'aprovada' | 'recusada'
export type Papel = 'organizador' | 'admin'

export interface Curso { id: number; nome: string }
export type CorBanner = 'amarelo' | 'azul' | 'verde' | 'vermelho' | 'roxo' | 'laranja'
export type IconeBanner = 'pata' | 'lixeira' | 'broto' | 'coracao' | 'arvore' | 'gota' | 'estrela' | 'livro'
/** Categoria = template do evento: banner + perguntas padrão do formulário */
export interface Categoria { id: number; nome: string; cor: CorBanner; icone: IconeBanner; perguntas: Pergunta[]; descricao: string | null }

export interface Participante {
  id: string
  nome: string
  email: string
  ra: string | null
  tipo: TipoParticipante
  curso_id: number | null
  ano_ingresso: number | null
  celular: string | null
  idade: number | null
  genero: string | null
  na_comunidade: boolean | null
  egresso: boolean
  observacoes: string | null
  criado_em: string
}

export type TipoPergunta = 'texto' | 'sim_nao' | 'numero' | 'opcao'
export interface Pergunta {
  id: string
  rotulo: string
  tipo: TipoPergunta
  obrigatoria?: boolean
  opcoes?: string[]
}

export interface Evento {
  id: number
  codigo_legado: string | null
  edicao: string | null
  titulo: string
  descricao: string | null
  categoria_id: number | null
  local: string | null
  inicio: string
  horas: number
  vagas: number | null
  inscricoes_ate: string | null
  status: StatusEvento
  perguntas: Pergunta[]
  observacoes: string | null
  imagem_url: string | null
  responsavel_id: string | null
}

/** Retorno de listar_eventos_abertos() */
export interface EventoPublico {
  id: number
  titulo: string
  descricao: string | null
  categoria: string | null
  local: string | null
  inicio: string
  horas: number
  vagas: number | null
  vagas_restantes: number | null
  inscricoes_ate: string | null
  status: StatusEvento
  perguntas: Pergunta[]
  imagem_url: string | null
  responsavel_nome: string | null
  responsavel_telefone: string | null
  responsavel_email: string | null
}

/** Retorno de listar_eventos_realizados() */
export interface EventoRealizado {
  id: number
  titulo: string
  categoria: string | null
  local: string | null
  inicio: string
  imagem_url: string | null
  presentes: number
}

/** Retorno de estatisticas_publicas(): só totais */
export interface EstatisticasPublicas { mutiroes: number; voluntarios: number; horas: number }

/** Retorno de consultar_ra() — sem e-mail/telefone de propósito */
export interface ConsultaRa {
  primeiro_nome: string
  tipo: TipoParticipante
  egresso: boolean
  horas: Omit<Saldo, 'participante_id'>
  participacoes: { evento_id: number; titulo: string; inicio: string; horas: number; status: StatusInscricao; status_evento: StatusEvento }[]
  solicitacoes: { horas: number; status: StatusSolicitacao; solicitado_em: string; decidido_em: string | null; observacao: string | null }[]
  ajustes: { horas: number; motivo: string; criado_em: string }[]
}

export interface Organizador {
  user_id: string; ra: string; nome: string; cargo: string | null; papel: Papel; criado_em: string
  /** contato público, mostrado nos eventos em que a pessoa é responsável */
  telefone_contato: string | null; email_contato: string | null
}
export interface Convite { ra: string; nome: string; cargo: string | null; papel: Papel; criado_em: string; expira_em: string; usado_em: string | null }

export interface Inscricao {
  id: number
  participante_id: string
  evento_id: number
  status: StatusInscricao
  origem: 'plataforma' | 'forms_legado' | 'planilha_legado' | 'manual'
  respostas: Record<string, string>
  presenca_registrada_em: string | null
  criado_em: string
}

export interface Saldo {
  participante_id: string
  horas_acumuladas: number
  horas_validadas: number
  horas_pendentes: number
  horas_disponiveis: number
}

export interface ResumoEvento {
  evento_id: number
  inscritos: number
  lista_espera: number
  sem_vaga: number
  presentes: number
  ausentes: number
  canceladas: number
}

export interface Solicitacao {
  id: number
  participante_id: string
  horas: number
  status: StatusSolicitacao
  solicitado_em: string
  decidido_em: string | null
  observacao: string | null
}

export interface Ajuste {
  id: number
  participante_id: string
  horas: number
  motivo: string
  criado_em: string
}

/** Retorno de meu_cadastro(): dados sensíveis só como indicativo */
export interface MeuCadastro {
  primeiro_nome: string
  tipo: TipoParticipante
  egresso: boolean
  tem_ra: boolean
  curso_id: number | null
  ano_ingresso: number | null
  na_comunidade: boolean | null
  celular_final: string
  tem_idade: boolean
  tem_genero: boolean
}
