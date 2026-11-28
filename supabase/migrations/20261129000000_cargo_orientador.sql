-- Cargo "Orientador(a)" (professor orientador do projeto) também valida horas,
-- como Capitã(o) e Vice-capitã(o) (organização, 29/11/2026).
create or replace function privado.cargo_valida(p_cargo text)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(translate(lower(btrim(p_cargo)), 'ãáâà', 'aaaa')
                  in ('capita', 'capitao', 'vice-capita', 'vice-capitao',
                      'orientador', 'orientadora', 'orientador(a)'), false);
$$;
