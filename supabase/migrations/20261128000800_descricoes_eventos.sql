-- Descrição dos eventos importados no formato "ONG – motivo do evento ou local", sem numeração
-- (informações confirmadas pela organização, 28/11/2026). Só preenche quem ainda não tem descrição.
-- APAVIVA passa para a categoria Agrofloresta (cultivo).

update public.eventos e set descricao = m.descricao
  from (values
    ('Gatos da Lagoa',           'ONG Gatos da Lagoa – Separação de tampinhas'),
    ('Pets no Parque',           'ONG Aliança do Bem – Feira de adoção no Parque Shopping Dom Pedro'),
    ('Pets Taquaral',            'ONG Aliança do Bem – Feira de adoção no Parque do Taquaral'),
    ('Adote Pets',               'ONG Aliança do Bem – Feira de adoção'),
    ('Feira de Adoção Paulínia', 'ONG Aliança do Bem – Feira de adoção'),
    ('Coleta (Rios Limpos)',     'Barão Verde + Rios Limpos – Coleta de lixo'),
    ('Coleta',                   'Barão Verde – Coleta de lixo'),
    ('Brigada Ambiental',        'Brigada Barão Sarue – Coleta de lixo'),
    ('Coleta (Brigada Barão)',   'Brigada Barão Sarue – Coleta de lixo'),
    ('Coleta de mudas',          'Praça do Coco – Coleta de mudas'),
    ('APAVIVA',                  'APAVIVA – Plantio de mudas'),
    ('Visita Floresta APA',      'APAVIVA – Visita guiada ao Sítio das Nativas'),
    ('Casa de Cultura',          'Casa de Cultura Fazenda Roseira – Mutirão de organização do espaço'),
    ('Mutirões na CCP',          'Casa da Criança Paralítica – Organização do espaço'),
    ('Reviva Seniors',           'Reviva Seniors – Visita à casa de repouso'),
    ('Enactus Limeira',          'Enactus Limeira – Ajuda nas Hortas de Campinas'),
    ('Integração no Taquaral',   'Mutirões – Integração do processo seletivo'),
    ('Bienal do Lixo',           'Bienal do Lixo – Coleta e triagem'),
    ('Arrecadação AAAFEQ',       'AAAFEQ – Arrecadação de alimentos'),
    ('Evento Extra UPA',         'Unicamp de Portas Abertas (UPA) – Estande na FEM'),
    ('CAF 2026 (1/3)',           'Ciência e Arte nas Férias (Unicamp) – Oficina com os alunos'),
    ('CAF 2026 (2/3)',           'Ciência e Arte nas Férias (Unicamp) – Oficina com os alunos'),
    ('CAF 2026 (3/3)',           'Ciência e Arte nas Férias (Unicamp) – Oficina com os alunos')
  ) as m (titulo, descricao)
 where e.titulo = m.titulo and e.descricao is null;

-- Agrofloresta: sem ONG, a descrição usa o local
update public.eventos set descricao = local || ' – Manejo agroflorestal'
 where titulo = 'Agrofloresta' and descricao is null
   and local in ('Agrofloresta Santa Isabel', 'Agrofloresta Coró-Coró');

update public.eventos set categoria_id = (select id from public.categorias_evento where nome = 'Agrofloresta')
 where codigo_legado like 'Evento 32 - APAVIVA%'
   and exists (select 1 from public.categorias_evento where nome = 'Agrofloresta');
