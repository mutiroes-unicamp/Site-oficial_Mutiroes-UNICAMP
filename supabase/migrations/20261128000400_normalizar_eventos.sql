-- Limpeza dos eventos importados da planilha (decidido pela organização em 28/11/2026):
-- * títulos sem número (o número fica na edição): "Agrofloresta 15" -> "Agrofloresta",
--   "Coleta 13 (Rios Limpos 5)" -> "Coleta (Rios Limpos)";
-- * edição preenchida a partir do código legado "Evento N - ..." onde estava vazia;
--   extras sem número inteiro (54.1, 65/2, Extra UPA) continuam sem edição;
-- * duas edições corrigidas onde o código legado e o nome do Forms concordam;
-- * "Coleta de mudas" passa para Agrofloresta.
-- Só toca linhas que ainda estão no estado antigo: rodar de novo não muda nada.

update public.eventos set titulo = 'Pets no Parque'
 where titulo ~ '^Pets no Parque - ';

update public.eventos set titulo = regexp_replace(titulo, '^Coleta \d+ \((.*?)(\s+\d+)?\)$', 'Coleta (\1)')
 where titulo ~ '^Coleta \d+ \(.*\)$';

update public.eventos set titulo = regexp_replace(titulo, '\s+\d+$', '')
 where titulo ~ '^(Agrofloresta|Coleta|Pets no Parque|Pets Taquaral|Gatos da Lagoa|APAVIVA) \d+$';

update public.eventos set edicao = '58ª Edição'
 where codigo_legado = 'Evento 58 - Pets no Parque 7' and edicao = '59ª Edição';
update public.eventos set edicao = '59ª Edição'
 where codigo_legado = 'Evento 59 - Pets Taquaral 5' and edicao = '60ª Edição';

update public.eventos set edicao = substring(codigo_legado from '^Evento (\d+)') || 'ª Edição'
 where edicao is null and codigo_legado ~ '^Evento \d+\s*-';

update public.eventos set categoria_id = (select id from public.categorias_evento where nome = 'Agrofloresta')
 where codigo_legado = 'Evento 2 - Coleta de mudas'
   and exists (select 1 from public.categorias_evento where nome = 'Agrofloresta');
