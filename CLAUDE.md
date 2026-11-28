# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Plataforma do projeto de extensão Mutirões UNICAMP: inscrição em eventos, lista de presença, horas de extensão e validação de horas. Substitui a planilha "Controle de Presença" + Google Forms. Código, UI, banco e mensagens de erro são em **português** — mantenha assim. Visão geral: [README.md](README.md); detalhes técnicos: [docs/DESENVOLVIMENTO.md](docs/DESENVOLVIMENTO.md).

## Comandos

Front-end (em `site/`):

```bash
npm ci
npm run dev         # http://localhost:5173/Site-oficial_Mutiroes-UNICAMP/
npm run typecheck   # tsc --noEmit
npm run build       # typecheck + vite build + copia index.html → 404.html (fallback de rotas no GitHub Pages)
```

Não há linter nem testes unitários de front. Os testes são do banco (requerem Docker), rodados na raiz do repo:

```bash
bash supabase/tests/run.sh                      # Postgres 17 descartável: stub_supabase.sql + migrations + rls_smoke.sql (dados fictícios)
npx supabase start                              # Supabase local, portas 553xx (Studio em :55323)
python3 -I scripts/migracao/importar.py <Data>  # gera <Data>/saida/importacao.sql a partir das planilhas
bash supabase/tests/api/run_api.sh <Data>       # api_test.cjs contra Auth real; faz `db reset` do banco local antes e depois
npx supabase db advisors
```

`<Data>` é a pasta de dados reais, **fora do repo** (`../Data`). Não altere as portas do `supabase/config.toml`: outro projeto local usa as portas padrão. Esse `config.toml` é só do ambiente local — nunca `config push` com ele.

## Arquitetura

- **Sem backend próprio.** SPA estática (React 19 + Vite + TS + Tailwind 4, `react-router` com BrowserRouter) no GitHub Pages, falando direto com o Supabase via `@supabase/supabase-js` e a chave publicável. Toda regra de acesso vive no banco (RLS + funções). Push em `main` que toque `site/**` publica sozinho ([.github/workflows/pages.yml](.github/workflows/pages.yml)).
- **Dois públicos, dois caminhos:**
  - Participantes **não fazem login**. Usam só RPCs `SECURITY DEFINER` em `public` (`consultar_ra`, `listar_eventos_abertos`, `listar_eventos_realizados`, `estatisticas_publicas` (só totais), `inscrever_publico`, `cancelar_inscricao_publico`, `solicitar_validacao_publico`, `meu_cadastro`, `atualizar_cadastro_publico`); as que alteram dados conferem o e-mail cadastrado. Nunca devolver e-mail/telefone ao público — só o primeiro nome. Os avisos `*_security_definer_function_executable` dos advisors nessas funções são intencionais.
  - Organização: Supabase Auth com e-mail técnico `admin.<RA>@mutiroes.invalid` + senha. Um gatilho em `auth.users` só aceita cadastro com convite em `convites_admin` e cria a linha em `organizadores`. Tabelas: RLS libera só para organização, GRANTs explícitos, `anon` revogado nas sensíveis (Supabase exige GRANTs explícitos em tabelas novas).
- **Permissões em três níveis**, aplicadas no banco e espelhadas no front (`Org` em [site/src/App.tsx](site/src/App.tsx), [site/src/lib/acesso.ts](site/src/lib/acesso.ts)): `papel` (`organizador` | `admin` — admin gerencia equipe; o banco impede remover o último admin) e `cargo` (só Capitã(o)/Vice-capitã(o), via `privado.cargo_valida`, leem e decidem `solicitacoes_validacao` e atribuem esses cargos). A checagem do front é só UX; a garantia é o RLS.
- **Cadastro pelo próprio participante:** `meu_cadastro` só devolve celular/idade/gênero como indicativo (o e-mail institucional é adivinhável pelo RA); em `atualizar_cadastro_publico` campo vazio = mantém. **Egresso** = `tipo 'externo'` + `egresso = true`, RA mantido, sem validação de horas; pelo site só vai de aluno → egresso (voltar, só a organização).
- **Responsável do evento:** `eventos.responsavel_id` → `organizadores`; o contato (`telefone_contato`, `email_contato`) é **público por decisão da organização** e sai em `listar_eventos_abertos`. Cada organizador edita só o próprio contato via `atualizar_meu_contato` (o UPDATE direto em `organizadores` é só de admin).
- **Categorias = templates** (aba Categorias): `categorias_evento` guarda `cor` e `icone` do banner (sem upload; desenhado em [site/src/banners.tsx](site/src/banners.tsx)) e `perguntas`/`descricao` padrão, copiadas para o evento novo ao escolher a categoria. Descrição = só o que título, categoria e local não dizem (ONG/parceiro ou motivo); a 1ª linha é o resumo mostrado na tabela da organização. O público acha o banner pelo nome da categoria que as RPCs devolvem. `eventos.imagem_url` e o bucket `eventos` ficaram sem uso.
- **Horas nunca são armazenadas nem digitadas.** A view `saldo_horas` calcula: acumuladas = presenças em `inscricoes` + `ajustes_horas`; disponíveis = acumuladas − validadas − pendentes. Ajuste manual = linha em `ajustes_horas` com motivo e autor.
- **Front:** telas públicas em `site/src/pages/publico`, telas da organização em `site/src/pages/admin` (lazy-loaded para o público não baixar). Padrões a reutilizar em `site/src/lib`: `useDados` (carregamento/erro/recarga), `ok`/`todos` (desembrulhar resposta; paginar além do limite de 1000 linhas), `msgErro`, `csv.ts`, `formato.ts`; componentes básicos em `site/src/ui.tsx`. Tipos do banco escritos à mão em `site/src/lib/tipos.ts`.
- **Migração:** `scripts/migracao/` (Python só com stdlib; `xlsx.py` lê .xlsx sem dependências) lê as planilhas antigas e gera `importacao.sql`, que confere as horas contra a planilha e faz rollback se divergir.

## Ao mudar o esquema

Crie uma **nova** migration em `supabase/migrations/` (nunca edite uma já aplicada em produção), atualize `site/src/lib/tipos.ts`, rode `supabase/tests/run.sh` (e o teste de API se mexer em RPC/Auth) e os advisors. Produção: `npx supabase db push --remote` — é ação em produção, confirme com a usuária antes.

## Dados pessoais (LGPD)

Repositório **público**. Nunca versionar planilhas, CSVs, dumps, `importacao.sql` ou relatórios de importação (ver [.gitignore](.gitignore)); backups vão em `../Data/backups/`. RG/CPF não são migrados nem guardados. Scripts de teste não imprimem RA/e-mail reais. `site/.env.production` é versionado de propósito (URL + chave publicável); secret key e `service_role` nunca entram no código.
