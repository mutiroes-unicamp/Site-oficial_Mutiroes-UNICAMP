-- Categoria "Separação de reciclagem" passa a se chamar só "Reciclagem" (organização, 28/11/2026).
update public.categorias_evento set nome = 'Reciclagem'
 where nome = 'Separação de reciclagem'
   and not exists (select 1 from public.categorias_evento where nome = 'Reciclagem');
