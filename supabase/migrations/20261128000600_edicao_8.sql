-- Agrofloresta de 26/04/2025 (código legado "Evento 8") é a 8ª edição; estava "9ª Edição"
-- (confirmado pela organização, 28/11/2026).
update public.eventos set edicao = '8ª Edição'
 where codigo_legado like 'Evento 8 %' and edicao = '9ª Edição';
