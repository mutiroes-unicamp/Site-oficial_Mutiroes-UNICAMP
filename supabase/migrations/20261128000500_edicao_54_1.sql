-- A Visita Floresta APA (código legado "Evento 54.1") conta como 54ª edição, junto com o
-- Gatos da Lagoa do "Evento 54" (decisão da organização, 28/11/2026).
update public.eventos set edicao = '54ª Edição'
 where codigo_legado like 'Evento 54.1 %' and edicao is null;
