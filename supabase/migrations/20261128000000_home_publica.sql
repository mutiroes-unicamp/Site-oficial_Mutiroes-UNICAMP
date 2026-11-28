-- Página inicial pública: foto dos eventos, eventos já realizados e números de impacto.

-- ---------------------------------------------------------------------
-- Foto do evento (URL pública de um objeto do bucket "eventos")
-- ---------------------------------------------------------------------
alter table public.eventos add column imagem_url text
  check (imagem_url is null or imagem_url ~ '^https?://');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('eventos', 'eventos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Leitura é pela URL pública do bucket; gravar/apagar só a organização.
create policy eventos_fotos_inserir on storage.objects for insert to authenticated
  with check (bucket_id = 'eventos' and (select privado.is_organizador()));
create policy eventos_fotos_alterar on storage.objects for update to authenticated
  using (bucket_id = 'eventos' and (select privado.is_organizador()))
  with check (bucket_id = 'eventos' and (select privado.is_organizador()));
create policy eventos_fotos_excluir on storage.objects for delete to authenticated
  using (bucket_id = 'eventos' and (select privado.is_organizador()));

-- ---------------------------------------------------------------------
-- listar_eventos_abertos(): passa a devolver imagem_url (tipo de retorno muda → drop)
-- ---------------------------------------------------------------------
drop function public.listar_eventos_abertos();
create function public.listar_eventos_abertos()
returns table (
  id bigint, titulo text, descricao text, categoria text, local text,
  inicio timestamptz, horas numeric, vagas integer, vagas_restantes integer,
  inscricoes_ate timestamptz, status public.status_evento, perguntas jsonb, imagem_url text
)
language sql stable security definer set search_path = ''
as $$
  select e.id, e.titulo, e.descricao, c.nome, e.local, e.inicio, e.horas, e.vagas,
         case when e.vagas is null then null
              else greatest(e.vagas - (select count(*) from public.inscricoes i
                                       where i.evento_id = e.id
                                         and i.status in ('inscrito', 'presente', 'ausente')), 0)::int
         end,
         e.inscricoes_ate, e.status, e.perguntas, e.imagem_url
  from public.eventos e
  left join public.categorias_evento c on c.id = e.categoria_id
  where e.status in ('inscricoes_abertas', 'inscricoes_encerradas') and e.inicio >= now()
  order by e.inicio;
$$;

-- ---------------------------------------------------------------------
-- Eventos já realizados (galeria da home). Só dados do evento + contagem.
-- ---------------------------------------------------------------------
create function public.listar_eventos_realizados(p_limite integer default 6)
returns table (
  id bigint, titulo text, categoria text, local text, inicio timestamptz, imagem_url text, presentes integer
)
language sql stable security definer set search_path = ''
as $$
  select e.id, e.titulo, c.nome, e.local, e.inicio, e.imagem_url,
         (select count(*) from public.inscricoes i where i.evento_id = e.id and i.status = 'presente')::int
  from public.eventos e
  left join public.categorias_evento c on c.id = e.categoria_id
  where e.status = 'realizado'
  order by e.inicio desc
  limit least(greatest(coalesce(p_limite, 6), 1), 24);
$$;

-- ---------------------------------------------------------------------
-- Números de impacto: só totais agregados, nenhum dado pessoal.
-- ---------------------------------------------------------------------
create function public.estatisticas_publicas()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'mutiroes', (select count(*) from public.eventos where status = 'realizado'),
    'voluntarios', (select count(distinct participante_id) from public.inscricoes where status = 'presente'),
    'horas', (select coalesce(sum(e.horas), 0) from public.inscricoes i
              join public.eventos e on e.id = i.evento_id where i.status = 'presente')
  );
$$;

revoke execute on function
  public.listar_eventos_abertos(), public.listar_eventos_realizados(integer), public.estatisticas_publicas()
  from public;
grant execute on function
  public.listar_eventos_abertos(), public.listar_eventos_realizados(integer), public.estatisticas_publicas()
  to anon, authenticated;
