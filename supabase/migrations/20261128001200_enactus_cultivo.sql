-- Enactus Limeira (ajuda nas Hortas de Campinas, código legado "Evento 12") é de cultivo:
-- categoria Agrofloresta (organização, 28/11/2026).
update public.eventos set categoria_id = (select id from public.categorias_evento where nome = 'Agrofloresta')
 where codigo_legado like 'Evento 12 - Enactus%'
   and exists (select 1 from public.categorias_evento where nome = 'Agrofloresta');
