-- Categorias como "template": banner (cor + ícone) e perguntas padrão do formulário de inscrição.
-- A edição usa as políticas que já existem (só organização altera; leitura pública).

alter table public.categorias_evento
  add column cor text not null default 'vermelho'
    check (cor in ('amarelo', 'azul', 'verde', 'vermelho', 'roxo', 'laranja')),
  add column icone text not null default 'coracao'
    check (icone in ('pata', 'lixeira', 'broto', 'coracao', 'arvore', 'gota', 'estrela', 'livro')),
  add column perguntas jsonb not null default '[]'
    check (jsonb_typeof(perguntas) = 'array');

-- Cores combinadas: PET amarelo, Coleta azul, Cultivo verde, Outros vermelho (o padrão)
update public.categorias_evento set cor = 'amarelo', icone = 'pata'
 where lower(nome) ~ '(pet|ado[cç][aã]o|gato|cachorro|animal)';
update public.categorias_evento set cor = 'azul', icone = 'lixeira'
 where lower(nome) ~ '(coleta|lixo|limpeza|res[ií]duo|reciclagem)';
update public.categorias_evento set cor = 'verde', icone = 'broto'
 where lower(nome) ~ '(agrofloresta|cultivo|plantio|horta|muda|reflorest)';
