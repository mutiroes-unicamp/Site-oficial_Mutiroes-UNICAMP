-- Teste de fumaça do RLS e das funções RPC (dados 100% fictícios).
-- Rodar com: bash supabase/tests/run.sh
-- Cada bloco diz no \echo o resultado esperado; "FALHA" = deve dar erro.
\set ON_ERROR_STOP 0
\pset footer off
-- Sem GRANTs aqui de propósito: valem só os que as migrations concedem.

insert into public.eventos (titulo, inicio, horas, vagas, status, perguntas) values
  ('Aberto 1 vaga', now() + interval '3 days', 5, 1, 'inscricoes_abertas',
   '[{"id":"carona","rotulo":"Precisa de carona?","tipo":"sim_nao","obrigatoria":true}]'),
  ('Rascunho', now() + interval '9 days', 3, null, 'planejado', '[]'),
  ('Já realizado', now() - interval '9 days', 4, null, 'realizado', '[]');
-- cadastro "importado da planilha" (e-mail com maiúscula: o banco normaliza)
insert into public.participantes (nome, email, ra, tipo) values ('Aluno B Silva', 'B@dac.unicamp.br', '222222', 'aluno_unicamp');
-- primeiro admin (bootstrap pelo SQL Editor: convite + "primeiro acesso")
insert into public.convites_admin (ra, nome, papel) values ('444444', 'Admin Teste', 'admin');

create function pg_temp.como(uid text) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid)::text, true);
end $$;
create function pg_temp.anon() returns void language plpgsql as $$
begin perform set_config('role', 'anon', true); end $$;

\echo '=== 1. anônimo consulta RA existente -> primeiro nome "Aluno", 0 h, sem e-mail | RA inexistente -> vazio'
begin; select pg_temp.anon() \gset x_
select r ->> 'primeiro_nome' as nome, r -> 'horas' ->> 'horas_acumuladas' as acumuladas, r ? 'email' as vaza_email
  from public.consultar_ra(' 222.222 ') r;
select public.consultar_ra('999999') is null as inexistente_vazio; rollback;

\echo '=== 2. anônimo lê participantes direto -> FALHA | eventos -> sem o rascunho'
begin; select pg_temp.anon() \gset x_
select count(*) from public.participantes; rollback;
begin; select pg_temp.anon() \gset x_
select titulo from public.eventos order by id; rollback;

\echo '=== 3. inscrição com e-mail que não confere -> FALHA'
begin; select pg_temp.anon() \gset x_
select public.inscrever_publico(1, '222222', 'outro@x.br', '{}', '{"carona":"Sim"}'); rollback;

\echo '=== 4. sem responder pergunta obrigatória -> FALHA'
begin; select pg_temp.anon() \gset x_
select public.inscrever_publico(1, '222222', 'b@dac.unicamp.br'); rollback;

\echo '=== 5. B se inscreve (1 vaga) -> inscrito, novo_cadastro false'
begin; select pg_temp.anon() \gset x_
select public.inscrever_publico(1, '222222', ' B@DAC.unicamp.br ', '{}', '{"carona":"Sim"}'); commit;

\echo '=== 6. RA novo sem nome -> FALHA | com nome -> lista_espera, novo_cadastro true'
begin; select pg_temp.anon() \gset x_
select public.inscrever_publico(1, '333333', 'c@dac.unicamp.br', '{}', '{"carona":"Não"}'); rollback;
begin; select pg_temp.anon() \gset x_
select public.inscrever_publico(1, '333333', 'c@dac.unicamp.br', '{"nome":"Aluna C","celular":"19 9"}', '{"carona":"Não"}'); commit;

\echo '=== 7. externo sem RA -> lista_espera, novo | outro RA com e-mail de B -> FALHA'
begin; select pg_temp.anon() \gset x_
select public.inscrever_publico(1, null, 'ext@gmail.com', '{"nome":"Externa D"}', '{"carona":"Sim"}'); commit;
begin; select pg_temp.anon() \gset x_
select public.inscrever_publico(1, '555555', 'b@dac.unicamp.br', '{"nome":"X"}', '{"carona":"Sim"}'); rollback;

\echo '=== 8. inscrever em rascunho / realizado / de novo -> FALHA x3'
begin; select pg_temp.anon() \gset x_
select public.inscrever_publico(2, '222222', 'b@dac.unicamp.br'); rollback;
begin; select pg_temp.anon() \gset x_
select public.inscrever_publico(3, '222222', 'b@dac.unicamp.br'); rollback;
begin; select pg_temp.anon() \gset x_
select public.inscrever_publico(1, '222222', 'b@dac.unicamp.br', '{}', '{"carona":"Sim"}'); rollback;

\echo '=== 9. eventos abertos -> só "Aberto 1 vaga", vagas_restantes 0'
begin; select pg_temp.anon() \gset x_
select titulo, vagas_restantes from public.listar_eventos_abertos(); rollback;

\echo '=== 10. B cancela com e-mail errado -> FALHA | certo -> ok; C (1ª da espera) é promovida'
begin; select pg_temp.anon() \gset x_
select public.cancelar_inscricao_publico(1, '222222', 'x@x.br'); rollback;
begin; select pg_temp.anon() \gset x_
select public.cancelar_inscricao_publico(1, '222222', 'b@dac.unicamp.br'); commit;
select p.nome, i.status from public.inscricoes i join public.participantes p on p.id = i.participante_id order by p.nome;

\echo '=== 11. cadastro no Auth sem convite -> FALHA x2 | com convite -> vira admin; convite usado'
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000f1', 'qualquer@gmail.com');
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000f2', 'admin.555555@mutiroes.invalid');
insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000a', 'admin.444444@mutiroes.invalid');
select o.ra, o.nome, o.papel, c.usado_em is not null as convite_usado
  from public.organizadores o join public.convites_admin c using (ra);

\echo '=== 12. reutilizar o mesmo convite -> FALHA'
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a2', 'ADMIN.444444@mutiroes.invalid');

\echo '=== 13. admin marca presença de C, ajuste +2h'
begin; select pg_temp.como('00000000-0000-0000-0000-00000000000a') \gset x_
update public.inscricoes set status = 'presente' where participante_id = (select id from public.participantes where ra = '333333');
insert into public.ajustes_horas (participante_id, horas, motivo) select id, 2, 'teste' from public.participantes where ra = '333333';
commit;
select status, presenca_registrada_por is not null as carimbado from public.inscricoes where status = 'presente';

\echo '=== 14. C pede: e-mail errado -> FALHA | 8h -> FALHA (saldo 7) | 3h -> ok | de novo -> FALHA'
begin; select pg_temp.anon() \gset x_
select public.solicitar_validacao_publico('333333', 'z@z.br', 1); rollback;
begin; select pg_temp.anon() \gset x_
select public.solicitar_validacao_publico('333333', 'c@dac.unicamp.br', 8); rollback;
begin; select pg_temp.anon() \gset x_
select public.solicitar_validacao_publico('333333', 'c@dac.unicamp.br', 3) > 0 as criada; commit;
begin; select pg_temp.anon() \gset x_
select public.solicitar_validacao_publico('333333', 'c@dac.unicamp.br', 1); rollback;

\echo '=== 15. consulta de C -> 7 acumuladas, 3 pendentes, 4 disponíveis, participação presente'
begin; select pg_temp.anon() \gset x_
select r -> 'horas' ->> 'horas_acumuladas' as acum, r -> 'horas' ->> 'horas_pendentes' as pend,
       r -> 'horas' ->> 'horas_disponiveis' as disp, r -> 'participacoes' -> 0 ->> 'status' as part
  from public.consultar_ra('333333') r; rollback;

\echo '=== 16. conta logada SEM papel de organização: vê 0 participantes, não cria convite (FALHA)'
insert into public.convites_admin (ra, nome) values ('666666', 'Sem papel');
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000e1', 'admin.666666@mutiroes.invalid');
delete from public.organizadores where ra = '666666';
begin; select pg_temp.como('00000000-0000-0000-0000-0000000000e1') \gset x_
select count(*) as participantes_visiveis from public.participantes; rollback;
begin; select pg_temp.como('00000000-0000-0000-0000-0000000000e1') \gset x_
insert into public.convites_admin (ra, nome) values ('777777', 'X'); rollback;

\echo '=== 17. organizador (não admin) cria convite -> FALHA | admin cria -> ok'
insert into public.convites_admin (ra, nome, papel) values ('888888', 'Org Comum', 'organizador');
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000b8', 'admin.888888@mutiroes.invalid');
begin; select pg_temp.como('00000000-0000-0000-0000-0000000000b8') \gset x_
insert into public.convites_admin (ra, nome) values ('999991', 'X'); rollback;
begin; select pg_temp.como('00000000-0000-0000-0000-00000000000a') \gset x_
insert into public.convites_admin (ra, nome) values ('999992', 'Convidado') returning ra; commit;

\echo '=== 18. remover / rebaixar o último admin -> FALHA, FALHA'
begin; select pg_temp.como('00000000-0000-0000-0000-00000000000a') \gset x_
select public.remover_organizador('00000000-0000-0000-0000-00000000000a'); rollback;
begin; select pg_temp.como('00000000-0000-0000-0000-00000000000a') \gset x_
update public.organizadores set papel = 'organizador' where ra = '444444'; rollback;

\echo '=== 19. admin redefine acesso do org 888888 -> conta apagada (0), membro (0), convite reaberto (t)'
begin; select pg_temp.como('00000000-0000-0000-0000-00000000000a') \gset x_
select public.redefinir_acesso_admin('00000000-0000-0000-0000-0000000000b8'); commit;
select (select count(*) from auth.users where email = 'admin.888888@mutiroes.invalid') as contas,
       (select count(*) from public.organizadores where ra = '888888') as membro,
       (select usado_em is null from public.convites_admin where ra = '888888') as convite_aberto;

\echo '=== 20. conta sem papel chama remover_organizador -> FALHA'
begin; select pg_temp.como('00000000-0000-0000-0000-0000000000e1') \gset x_
select public.remover_organizador('00000000-0000-0000-0000-00000000000a'); rollback;

\echo '=== 21. aluno sem RA -> FALHA (constraint) | e-mail duplicado com maiúsculas -> FALHA'
insert into public.participantes (nome, email, tipo) values ('Sem RA', 'semra@x.br', 'aluno_unicamp');
insert into public.participantes (nome, email, tipo) values ('Dup', 'EXT@Gmail.com', 'externo');

-- ---------------------------------------------------------------------
-- Validação restrita a Capitã(o) / Vice-capitã(o)  (migration validacao_por_cargo)
-- ---------------------------------------------------------------------
\echo '=== 22. admin SEM cargo: vê 0 solicitações, mas o saldo de C mostra 3 h pendentes'
begin; select pg_temp.como('00000000-0000-0000-0000-00000000000a') \gset x_
select (select count(*) from public.solicitacoes_validacao) as solicitacoes_visiveis,
       (select horas_pendentes from public.saldo_horas s join public.participantes p on p.id = s.participante_id where p.ra = '333333') as pendentes_no_saldo;
rollback;

\echo '=== 23. admin sem cargo: aprova -> 0 linhas | se dá "Capitã" -> FALHA | convida "Vice-capitão" -> FALHA | cargo "Tesoureira" -> ok'
begin; select pg_temp.como('00000000-0000-0000-0000-00000000000a') \gset x_
update public.solicitacoes_validacao set status = 'aprovada'; commit;
select status from public.solicitacoes_validacao;
begin; select pg_temp.como('00000000-0000-0000-0000-00000000000a') \gset x_
update public.organizadores set cargo = 'Capitã' where ra = '444444'; rollback;
begin; select pg_temp.como('00000000-0000-0000-0000-00000000000a') \gset x_
insert into public.convites_admin (ra, nome, cargo, papel) values ('777001', 'Vice', 'Vice-capitão', 'admin'); rollback;
begin; select pg_temp.como('00000000-0000-0000-0000-00000000000a') \gset x_
update public.organizadores set cargo = 'Tesoureira' where ra = '444444' returning cargo; commit;

\echo '=== 24. SQL Editor define "capitã" (minúscula) -> admin passa a ver 1 solicitação e aprova'
update public.organizadores set cargo = 'capitã' where ra = '444444';
begin; select pg_temp.como('00000000-0000-0000-0000-00000000000a') \gset x_
select count(*) as solicitacoes_visiveis from public.solicitacoes_validacao;
update public.solicitacoes_validacao set status = 'aprovada' where status = 'pendente' returning status; commit;

\echo '=== 25. capitã convida Vice-capitão -> ok; ele cria conta e vê as solicitações (1)'
begin; select pg_temp.como('00000000-0000-0000-0000-00000000000a') \gset x_
insert into public.convites_admin (ra, nome, cargo, papel) values ('777001', 'Vice Teste', 'Vice-capitão', 'admin') returning cargo; commit;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000000771', 'admin.777001@mutiroes.invalid');
begin; select pg_temp.como('00000000-0000-0000-0000-000000000771') \gset x_
select o.cargo, (select count(*) from public.solicitacoes_validacao) as solicitacoes_visiveis
  from public.organizadores o where o.ra = '777001'; rollback;

\echo '=== 26. admin SEM cargo redefine o acesso do vice -> ok, convite reaberto mantém "Vice-capitão"'
insert into public.convites_admin (ra, nome, papel) values ('777002', 'Admin Sem Cargo', 'admin');
insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000000772', 'admin.777002@mutiroes.invalid');
begin; select pg_temp.como('00000000-0000-0000-0000-000000000772') \gset x_
select public.redefinir_acesso_admin('00000000-0000-0000-0000-000000000771'); commit;
select cargo, usado_em is null as reaberto from public.convites_admin where ra = '777001';

\echo '=== 27. home: eventos realizados -> "Já realizado" com 0 presentes | estatísticas -> mutiroes 1, sem dados pessoais'
begin; select pg_temp.anon() \gset x_
select titulo, presentes from public.listar_eventos_realizados();
select r, r ?| array['email', 'nome', 'ra'] as vaza from public.estatisticas_publicas() r;
select titulo, imagem_url from public.listar_eventos_abertos(); rollback;

\echo '=== 28. foto: anônimo grava no bucket -> FALHA | organizador grava -> ok (contagem 0: não há política de leitura, a foto é lida pela URL pública) | URL inválida em eventos -> FALHA'
begin; select pg_temp.anon() \gset x_
insert into storage.objects (bucket_id, name) values ('eventos', 'x.jpg'); rollback;
begin; select pg_temp.como('00000000-0000-0000-0000-000000000772') \gset x_
select privado.is_organizador() as eh_org;
insert into storage.objects (bucket_id, name) values ('eventos', 'y.jpg');
select count(*) as fotos_gravadas from storage.objects where bucket_id = 'eventos'; rollback;
update public.eventos set imagem_url = 'javascript:alert(1)' where id = 1;

\echo '=== 29. meu_cadastro: e-mail errado -> FALHA | certo -> sem celular/idade/gênero crus | RA inexistente -> null'
update public.participantes set celular = '(19) 98765-4321', idade = 22 where ra = '222222';
begin; select pg_temp.anon() \gset x_
select public.meu_cadastro('222222', 'x@x.br'); rollback;
begin; select pg_temp.anon() \gset x_
select r ->> 'primeiro_nome' as nome, r ->> 'celular_final' as cel_final, r ->> 'tem_idade' as tem_idade,
       r ? 'celular' or r ? 'idade' or r ? 'email' as vaza
  from public.meu_cadastro('222222', 'B@dac.unicamp.br') r;
select public.meu_cadastro('999998', 'b@dac.unicamp.br') is null as inexistente_null; rollback;

\echo '=== 30. atualizar: e-mail novo já usado por outro -> FALHA | B troca celular e se marca egresso -> externo, RA mantido, campos vazios mantêm'
insert into public.participantes (nome, email, tipo) values ('Outra Pessoa', 'outra@x.br', 'externo');
begin; select pg_temp.anon() \gset x_
select public.atualizar_cadastro_publico('222222', 'b@dac.unicamp.br', '{}', 'outra@x.br'); rollback;
begin; select pg_temp.anon() \gset x_
select public.atualizar_cadastro_publico('222222', 'b@dac.unicamp.br', '{"celular":"(19) 91111-2222","idade":""}', null, true); commit;
select tipo, egresso, ra, celular, idade from public.participantes where ra = '222222';

\echo '=== 31. egresso pede validação -> FALHA | externo comum tenta virar egresso -> FALHA'
begin; select pg_temp.anon() \gset x_
select public.solicitar_validacao_publico('222222', 'b@dac.unicamp.br', 1); rollback;
begin; select pg_temp.anon() \gset x_
select public.atualizar_cadastro_publico(null, 'outra@x.br', '{}', null, true); rollback;

\echo '=== 32. egresso se inscreve como externo (só e-mail) e pelo RA -> ok x2, continua externo/egresso'
insert into public.eventos (titulo, inicio, horas, status) values
  ('Aberto egresso A', now() + interval '4 days', 2, 'inscricoes_abertas'),
  ('Aberto egresso B', now() + interval '5 days', 2, 'inscricoes_abertas');
begin; select pg_temp.anon() \gset x_
select public.inscrever_publico((select id from public.eventos where titulo = 'Aberto egresso A'), null, 'b@dac.unicamp.br') ->> 'status' as status; commit;
begin; select pg_temp.anon() \gset x_
select public.inscrever_publico((select id from public.eventos where titulo = 'Aberto egresso B'), '222222', 'b@dac.unicamp.br') ->> 'status' as status; commit;
select tipo, egresso, ra from public.participantes where ra = '222222';

\echo '=== 33. troca de e-mail -> ok; e-mail antigo deixa de valer'
begin; select pg_temp.anon() \gset x_
select public.atualizar_cadastro_publico('222222', 'b@dac.unicamp.br', '{}', 'Novo.B@x.br') ->> 'email' as email; commit;
begin; select pg_temp.anon() \gset x_
select public.meu_cadastro('222222', 'b@dac.unicamp.br'); rollback;

\echo '=== 34. categorias: anônimo altera cor -> FALHA (sem permissão) | organizador muda cor/perguntas -> ok | cor inválida -> FALHA | (criadas após a migration: ficam no padrão vermelho/coração)'
insert into public.categorias_evento (nome) values ('Coleta de lixo'), ('Feira de adoção');
begin; select pg_temp.anon() \gset x_
update public.categorias_evento set cor = 'azul' where nome = 'Feira de adoção'; rollback;
begin; select pg_temp.como('00000000-0000-0000-0000-000000000772') \gset x_
update public.categorias_evento set cor = 'roxo', perguntas = '[{"id":"x","rotulo":"X?","tipo":"texto"}]'
 where nome = 'Feira de adoção' returning nome, cor, icone, jsonb_array_length(perguntas) as perguntas; rollback;
update public.categorias_evento set cor = 'preto' where nome = 'Coleta de lixo';
select nome, cor, icone from public.categorias_evento order by nome;

\echo '=== 35. contato: organizador atualiza o próprio -> ok | anônimo -> FALHA | e-mail inválido -> FALHA'
begin; select pg_temp.como('00000000-0000-0000-0000-000000000772') \gset x_
select public.atualizar_meu_contato(' (19) 99999-0000 ', 'Org@Exemplo.br'); commit;
select telefone_contato, email_contato from public.organizadores where user_id = '00000000-0000-0000-0000-000000000772';
begin; select pg_temp.anon() \gset x_
select public.atualizar_meu_contato('1', 'a@b.br'); rollback;
begin; select pg_temp.como('00000000-0000-0000-0000-000000000772') \gset x_
select public.atualizar_meu_contato('1', 'sem-arroba'); rollback;

\echo '=== 36. evento com responsável -> lista pública traz nome/telefone/e-mail; organizadores continua fechado ao anônimo'
update public.eventos set responsavel_id = '00000000-0000-0000-0000-000000000772' where titulo = 'Aberto egresso A';
begin; select pg_temp.anon() \gset x_
select titulo, responsavel_nome, responsavel_telefone, responsavel_email from public.listar_eventos_abertos() where responsavel_nome is not null;
select count(*) from public.organizadores; rollback;

\echo '=== 37. cargo Orientador(a) valida horas (t t t) | cargo qualquer não (f)'
select privado.cargo_valida('Orientador(a)'), privado.cargo_valida(' orientadora '), privado.cargo_valida('Orientador'), privado.cargo_valida('Tesoureira');
