-- Descrições sem redundância: só o que o título, a categoria e o local ainda não dizem
-- (normalmente a ONG/parceiro ou o motivo). Ex.: num "Gatos da Lagoa" não repetir
-- "ONG Gatos da Lagoa"; numa Feira de adoção não repetir "feira de adoção".
-- Também: descrição padrão por categoria (template), usada nos eventos novos, e a categoria
-- "Gatos da Lagoa" (nome da ONG) passa a se chamar "Separação de reciclagem" (o tipo de evento).
-- Decidido pela organização em 28/11/2026. Troca só os textos exatos gravados antes.

update public.eventos e set descricao = m.nova
  from (values
    ('ONG Gatos da Lagoa – Separação de tampinhas',                          'Tampinhas'),
    ('ONG Aliança do Bem – Feira de adoção no Parque Shopping Dom Pedro',    'ONG Aliança do Bem'),
    ('ONG Aliança do Bem – Feira de adoção no Parque do Taquaral',           'ONG Aliança do Bem'),
    ('ONG Aliança do Bem – Feira de adoção',                                 'ONG Aliança do Bem'),
    ('Barão Verde + Rios Limpos – Coleta de lixo',                           'Barão Verde'),
    ('Barão Verde – Coleta de lixo',                                         'Barão Verde'),
    ('Brigada Barão Sarue – Coleta de lixo',                                 'Brigada Barão Sarue'),
    ('Agrofloresta Coró-Coró – Manejo agroflorestal',                        'Manejo agroflorestal'),
    ('Agrofloresta Santa Isabel – Manejo agroflorestal',                     'Manejo agroflorestal'),
    ('Ciência e Arte nas Férias (Unicamp) – Oficina com os alunos',          'Ciência e Arte nas Férias – Oficina com os alunos'),
    ('APAVIVA – Plantio de mudas',                                           'Plantio de mudas'),
    ('APAVIVA – Visita guiada ao Sítio das Nativas',                         'APAVIVA'),
    ('Casa de Cultura Fazenda Roseira – Mutirão de organização do espaço',   'Organização do espaço'),
    ('Reviva Seniors – Visita à casa de repouso',                            'Visita à casa de repouso'),
    ('Enactus Limeira – Ajuda nas Hortas de Campinas',                       'Ajuda nas hortas'),
    ('Mutirões – Integração do processo seletivo',                           'Processo seletivo'),
    ('Bienal do Lixo – Coleta e triagem',                                    'Coleta e triagem'),
    ('AAAFEQ – Arrecadação de alimentos',                                    'Alimentos'),
    ('Unicamp de Portas Abertas (UPA) – Estande na FEM',                     'Unicamp de Portas Abertas')
  ) as m (antiga, nova)
 where e.descricao = m.antiga;

-- Título, categoria e local já dizem tudo
update public.eventos set descricao = null where descricao = 'Praça do Coco – Coleta de mudas';

-- 69ª: a primeira linha segue o padrão; a recomendação aos participantes continua abaixo
update public.eventos
   set descricao = E'ONG Aliança do Bem\n\nRecomendação: utilize repelente e, se quiser, leve sua garrafa de água e um lanche.'
 where descricao like 'O Evento será realizado em parceria com a ONG Aliança do Bem%';

-- ---------------------------------------------------------------------
-- Template: descrição padrão da categoria
-- ---------------------------------------------------------------------
alter table public.categorias_evento add column descricao text
  check (descricao is null or btrim(descricao) <> '');

update public.categorias_evento c set descricao = m.descricao
  from (values
    ('Gatos da Lagoa',  'Tampinhas'),
    ('Feira de adoção', 'ONG Aliança do Bem'),
    ('Coleta de lixo',  'Barão Verde'),
    ('Agrofloresta',    'Manejo agroflorestal')
  ) as m (nome, descricao)
 where c.nome = m.nome and c.descricao is null;

update public.categorias_evento set nome = 'Separação de reciclagem'
 where nome = 'Gatos da Lagoa'
   and not exists (select 1 from public.categorias_evento where nome = 'Separação de reciclagem');
