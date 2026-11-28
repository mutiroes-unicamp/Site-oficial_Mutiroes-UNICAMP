-- Visita Floresta APA (APAVIVA, código legado "Evento 54.1") é de cultivo: categoria Agrofloresta,
-- como o outro evento da APAVIVA (organização, 28/11/2026).
update public.eventos set categoria_id = (select id from public.categorias_evento where nome = 'Agrofloresta')
 where codigo_legado like 'Evento 54.1 %'
   and exists (select 1 from public.categorias_evento where nome = 'Agrofloresta');
