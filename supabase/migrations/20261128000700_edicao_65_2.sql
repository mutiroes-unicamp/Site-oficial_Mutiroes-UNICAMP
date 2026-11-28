-- Gatos da Lagoa do "Evento 65/2" conta como 65ª edição, junto com a Coleta (Rios Limpos)
-- do "Evento 65" (decisão da organização, 28/11/2026).
update public.eventos set edicao = '65ª Edição'
 where codigo_legado like 'Evento 65/2 %' and edicao is null;
