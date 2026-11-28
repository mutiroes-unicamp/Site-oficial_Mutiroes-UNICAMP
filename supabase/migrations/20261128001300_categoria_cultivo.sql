-- Categoria "Cultivo" (verde), diferente de Agrofloresta. Recebe APAVIVA (32ª), Visita Floresta APA
-- (54ª, APAVIVA) e Enactus Limeira (12ª, hortas), que estavam provisoriamente em Agrofloresta
-- (organização, 28/11/2026).
insert into public.categorias_evento (nome, cor, icone)
values ('Cultivo', 'verde', 'arvore')
on conflict (nome) do nothing;

update public.eventos set categoria_id = (select id from public.categorias_evento where nome = 'Cultivo')
 where codigo_legado like any (array['Evento 32 - APAVIVA%', 'Evento 54.1 %', 'Evento 12 - Enactus%']);
