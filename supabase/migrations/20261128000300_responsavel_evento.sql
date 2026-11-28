-- Responsável por evento: escolhido na equipe; o contato (telefone/e-mail) é PÚBLICO no site,
-- por decisão da organização. Cada organizador cadastra o próprio contato.

alter table public.organizadores
  add column telefone_contato text check (telefone_contato is null or btrim(telefone_contato) <> ''),
  add column email_contato text check (email_contato is null or email_contato ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$');

alter table public.eventos
  add column responsavel_id uuid references public.organizadores (user_id) on delete set null;

-- O próprio organizador atualiza só o seu contato (a política de UPDATE em organizadores
-- é só de admin, porque a linha também tem papel e cargo).
create function public.atualizar_meu_contato(p_telefone text, p_email text)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
begin
  update public.organizadores set
    telefone_contato = nullif(btrim(coalesce(p_telefone, '')), ''),
    email_contato    = nullif(lower(btrim(coalesce(p_email, ''))), '')
  where user_id = (select auth.uid());
  if not found then
    raise exception 'Apenas organizadores podem fazer isso';
  end if;
end $$;

revoke execute on function public.atualizar_meu_contato(text, text) from public, anon;
grant execute on function public.atualizar_meu_contato(text, text) to authenticated;

-- ---------------------------------------------------------------------
-- listar_eventos_abertos(): passa a devolver o responsável e o contato (tipo de retorno muda → drop)
-- ---------------------------------------------------------------------
drop function public.listar_eventos_abertos();
create function public.listar_eventos_abertos()
returns table (
  id bigint, titulo text, descricao text, categoria text, local text,
  inicio timestamptz, horas numeric, vagas integer, vagas_restantes integer,
  inscricoes_ate timestamptz, status public.status_evento, perguntas jsonb, imagem_url text,
  responsavel_nome text, responsavel_telefone text, responsavel_email text
)
language sql stable security definer set search_path = ''
as $$
  select e.id, e.titulo, e.descricao, c.nome, e.local, e.inicio, e.horas, e.vagas,
         case when e.vagas is null then null
              else greatest(e.vagas - (select count(*) from public.inscricoes i
                                       where i.evento_id = e.id
                                         and i.status in ('inscrito', 'presente', 'ausente')), 0)::int
         end,
         e.inscricoes_ate, e.status, e.perguntas, e.imagem_url,
         o.nome, o.telefone_contato, o.email_contato
  from public.eventos e
  left join public.categorias_evento c on c.id = e.categoria_id
  left join public.organizadores o on o.user_id = e.responsavel_id
  where e.status in ('inscricoes_abertas', 'inscricoes_encerradas') and e.inicio >= now()
  order by e.inicio;
$$;

revoke execute on function public.listar_eventos_abertos() from public;
grant execute on function public.listar_eventos_abertos() to anon, authenticated;
