-- Cadastro pelo próprio participante + egressos.
-- Egresso: quem se formou passa a contar como comunidade externa (tipo 'externo'),
-- mantém o RA (por precaução, para o histórico) e não pode solicitar validação de horas.

alter table public.participantes add column egresso boolean not null default false;
alter table public.participantes add constraint egresso_e_externo check (not egresso or tipo = 'externo');

-- ---------------------------------------------------------------------
-- consultar_ra: passa a informar se é egresso
-- ---------------------------------------------------------------------
create or replace function public.consultar_ra(p_ra text)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'primeiro_nome', split_part(p.nome, ' ', 1),
    'tipo', p.tipo,
    'egresso', p.egresso,
    'horas', (select to_jsonb(s) - 'participante_id' from public.saldo_horas s where s.participante_id = p.id),
    'participacoes', coalesce((
      select jsonb_agg(jsonb_build_object(
               'evento_id', e.id, 'titulo', e.titulo, 'inicio', e.inicio, 'horas', e.horas,
               'status', i.status, 'status_evento', e.status) order by e.inicio desc)
      from public.inscricoes i join public.eventos e on e.id = i.evento_id
      where i.participante_id = p.id), '[]'),
    'solicitacoes', coalesce((
      select jsonb_agg(jsonb_build_object(
               'horas', s.horas, 'status', s.status, 'solicitado_em', s.solicitado_em,
               'decidido_em', s.decidido_em,
               'observacao', case when s.status = 'recusada' then s.observacao end) order by s.solicitado_em desc)
      from public.solicitacoes_validacao s where s.participante_id = p.id), '[]'),
    'ajustes', coalesce((
      select jsonb_agg(jsonb_build_object('horas', a.horas, 'motivo', a.motivo, 'criado_em', a.criado_em)
                       order by a.criado_em desc)
      from public.ajustes_horas a where a.participante_id = p.id), '[]')
  )
  from public.participantes p
  where p.ra = privado.ra_limpo(p_ra);
$$;

-- ---------------------------------------------------------------------
-- inscrever_publico: egresso não volta a ser aluno; quem se inscreve como
-- externo pelo e-mail é aceito mesmo tendo RA guardado
-- ---------------------------------------------------------------------
create or replace function public.inscrever_publico(
  p_evento_id bigint, p_ra text, p_email text,
  p_dados jsonb default '{}', p_respostas jsonb default '{}'
)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_ra       text := privado.ra_limpo(p_ra);
  v_email    text := privado.email_limpo(p_email);
  v_ev       public.eventos;
  v_p        public.participantes;
  v_novo     boolean := false;
  v_ocupadas integer;
  v_status   public.status_inscricao;
  v_atual    public.status_inscricao;
  v_perg     jsonb;
  v_nome     text;
begin
  if p_dados is null or jsonb_typeof(p_dados) <> 'object' then p_dados := '{}'; end if;
  if p_respostas is null or jsonb_typeof(p_respostas) <> 'object' then p_respostas := '{}'; end if;
  if v_ra is not null and v_ra !~ '^\d{5,6}$' then
    raise exception 'RA inválido: use 5 ou 6 dígitos';
  end if;

  -- evento (travado: a contagem de vagas não tem corrida)
  select * into v_ev from public.eventos where id = p_evento_id for update;
  if not found or v_ev.status = 'planejado' then
    raise exception 'Evento não encontrado';
  end if;
  if v_ev.status <> 'inscricoes_abertas'
     or (v_ev.inscricoes_ate is not null and now() > v_ev.inscricoes_ate) then
    raise exception 'As inscrições para este evento estão encerradas';
  end if;
  for v_perg in select * from jsonb_array_elements(v_ev.perguntas) loop
    if coalesce((v_perg ->> 'obrigatoria')::boolean, false)
       and coalesce(btrim(p_respostas ->> (v_perg ->> 'id')), '') = '' then
      raise exception 'Responda: %', v_perg ->> 'rotulo';
    end if;
  end loop;

  -- participante
  if v_ra is not null then
    select * into v_p from public.participantes where ra = v_ra for update;
  end if;
  if v_p.id is null then
    select * into v_p from public.participantes where email = v_email for update;
    if v_p.id is not null and v_ra is not null and v_p.ra is not null and v_p.ra is distinct from v_ra then
      raise exception 'Este e-mail já está cadastrado com outro RA. Confira o RA ou fale com a organização.';
    end if;
  end if;

  if v_p.id is not null then
    if v_p.email::text <> v_email then
      raise exception 'O e-mail informado não confere com o cadastro deste RA. Use o e-mail que você informou ao Mutirões ou fale com a organização.';
    end if;
    -- completa só o que está vazio (e registra o RA de quem era externo; egresso continua externo)
    update public.participantes set
      ra            = coalesce(ra, v_ra),
      tipo          = case when not egresso and coalesce(ra, v_ra) is not null then 'aluno_unicamp' else tipo end,
      curso_id      = coalesce(curso_id, nullif(p_dados ->> 'curso_id', '')::smallint),
      ano_ingresso  = coalesce(ano_ingresso, nullif(p_dados ->> 'ano_ingresso', '')::smallint),
      celular       = coalesce(celular, nullif(btrim(p_dados ->> 'celular'), '')),
      idade         = coalesce(idade, nullif(p_dados ->> 'idade', '')::smallint),
      genero        = coalesce(genero, nullif(p_dados ->> 'genero', '')),
      na_comunidade = coalesce(na_comunidade, (p_dados ->> 'na_comunidade')::boolean)
    where id = v_p.id
    returning * into v_p;
  else
    v_nome := nullif(btrim(p_dados ->> 'nome'), '');
    if v_nome is null then
      raise exception 'Informe seu nome completo';
    end if;
    insert into public.participantes
      (nome, email, ra, tipo, curso_id, ano_ingresso, celular, idade, genero, na_comunidade)
    values (
      v_nome, v_email, v_ra,
      case when v_ra is null then 'externo' else 'aluno_unicamp' end::public.tipo_participante,
      nullif(p_dados ->> 'curso_id', '')::smallint,
      nullif(p_dados ->> 'ano_ingresso', '')::smallint,
      nullif(btrim(p_dados ->> 'celular'), ''),
      nullif(p_dados ->> 'idade', '')::smallint,
      nullif(p_dados ->> 'genero', ''),
      (p_dados ->> 'na_comunidade')::boolean)
    returning * into v_p;
    v_novo := true;
  end if;

  -- inscrição
  select status into v_atual from public.inscricoes
   where evento_id = p_evento_id and participante_id = v_p.id;
  if v_atual is not null and v_atual <> 'cancelada' then
    raise exception 'Você já está inscrito(a) neste evento';
  end if;
  select count(*) into v_ocupadas from public.inscricoes
   where evento_id = p_evento_id and status in ('inscrito', 'presente', 'ausente');
  v_status := case when v_ev.vagas is not null and v_ocupadas >= v_ev.vagas
                   then 'lista_espera' else 'inscrito' end;

  insert into public.inscricoes (participante_id, evento_id, status, origem, respostas)
  values (v_p.id, p_evento_id, v_status, 'plataforma', p_respostas)
  on conflict (participante_id, evento_id) do update
     set status = excluded.status, respostas = excluded.respostas, criado_em = now();

  return jsonb_build_object('status', v_status, 'primeiro_nome', split_part(v_p.nome, ' ', 1),
                            'novo_cadastro', v_novo);
end $$;

-- ---------------------------------------------------------------------
-- solicitar_validacao_publico: só alunos da Unicamp
-- ---------------------------------------------------------------------
create or replace function public.solicitar_validacao_publico(p_ra text, p_email text, p_horas numeric)
returns bigint
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_p    public.participantes;
  v_disp numeric;
  v_id   bigint;
begin
  if privado.ra_limpo(p_ra) is null then
    raise exception 'Informe seu RA';
  end if;
  if p_horas is null or p_horas <= 0 then
    raise exception 'Informe uma quantidade de horas maior que zero';
  end if;
  if p_horas <> round(p_horas, 1) then
    raise exception 'Use no máximo uma casa decimal';
  end if;

  v_p := privado.participante_conferido(p_ra, p_email);  -- trava a linha do participante

  if v_p.tipo <> 'aluno_unicamp' then
    raise exception 'A validação de horas é só para alunos da Unicamp. Egressos e comunidade externa não podem solicitar.';
  end if;

  if exists (select 1 from public.solicitacoes_validacao
              where participante_id = v_p.id and status = 'pendente') then
    raise exception 'Você já tem uma solicitação pendente. Aguarde a análise da organização.';
  end if;
  select horas_disponiveis into v_disp from public.saldo_horas where participante_id = v_p.id;
  if p_horas > coalesce(v_disp, 0) then
    raise exception 'Horas insuficientes: você tem % h disponíveis', coalesce(v_disp, 0);
  end if;

  insert into public.solicitacoes_validacao (participante_id, horas)
  values (v_p.id, p_horas) returning id into v_id;
  return v_id;
end $$;

-- ---------------------------------------------------------------------
-- meu_cadastro: dados atuais para a pessoa revisar, após conferir o e-mail.
-- Com RA busca pelo RA; sem RA, pelo e-mail. Sem cadastro -> null.
-- O e-mail institucional é adivinhável a partir do RA, então celular, idade e
-- gênero NÃO voltam: só um indicativo (fim do celular, "já informado").
-- ---------------------------------------------------------------------
create function public.meu_cadastro(p_ra text, p_email text)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_ra    text := privado.ra_limpo(p_ra);
  v_email text := privado.email_limpo(p_email);
  v_p     public.participantes;
begin
  if v_ra is not null then
    select * into v_p from public.participantes where ra = v_ra;
  else
    select * into v_p from public.participantes where email = v_email;
  end if;
  if v_p.id is null then
    return null;
  end if;
  if v_p.email::text <> v_email then
    raise exception 'O e-mail informado não confere com o cadastro. Use o e-mail que você informou ao Mutirões ou fale com a organização.';
  end if;
  return jsonb_build_object(
    'primeiro_nome', split_part(v_p.nome, ' ', 1),
    'tipo', v_p.tipo,
    'egresso', v_p.egresso,
    'tem_ra', v_p.ra is not null,
    'curso_id', v_p.curso_id,
    'ano_ingresso', v_p.ano_ingresso,
    'na_comunidade', v_p.na_comunidade,
    'celular_final', right(regexp_replace(coalesce(v_p.celular, ''), '\D', '', 'g'), 2),
    'tem_idade', v_p.idade is not null,
    'tem_genero', v_p.genero is not null
  );
end $$;

-- ---------------------------------------------------------------------
-- atualizar_cadastro_publico: a própria pessoa atualiza os dados.
-- Campo vazio/ausente em p_dados = mantém o atual. RA e vínculo de aluno
-- não mudam por aqui (só a organização); a única mudança de vínculo é
-- aluno -> egresso (p_egresso), sem volta pelo site.
-- p_dados: {nome, curso_id, ano_ingresso, celular, idade, genero, na_comunidade}
-- ---------------------------------------------------------------------
create function public.atualizar_cadastro_publico(
  p_ra text, p_email text, p_dados jsonb default '{}', p_novo_email text default null, p_egresso boolean default false
)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_p     public.participantes;
  v_novo  text;
begin
  if p_dados is null or jsonb_typeof(p_dados) <> 'object' then p_dados := '{}'; end if;
  v_p := privado.participante_conferido(p_ra, p_email);  -- confere o e-mail atual e trava a linha

  if nullif(btrim(coalesce(p_novo_email, '')), '') is not null then
    v_novo := privado.email_limpo(p_novo_email);
    if v_novo <> v_p.email::text
       and exists (select 1 from public.participantes where email = v_novo and id <> v_p.id) then
      raise exception 'Este e-mail já está em outro cadastro. Fale com a organização.';
    end if;
  end if;
  if coalesce(p_egresso, false) and v_p.tipo <> 'aluno_unicamp' and not v_p.egresso then
    raise exception 'Só alunos da Unicamp podem se marcar como formados.';
  end if;

  update public.participantes set
    nome          = coalesce(nullif(btrim(p_dados ->> 'nome'), ''), nome),
    email         = coalesce(v_novo, email),
    curso_id      = coalesce(nullif(p_dados ->> 'curso_id', '')::smallint, curso_id),
    ano_ingresso  = coalesce(nullif(p_dados ->> 'ano_ingresso', '')::smallint, ano_ingresso),
    celular       = coalesce(nullif(btrim(p_dados ->> 'celular'), ''), celular),
    idade         = coalesce(nullif(p_dados ->> 'idade', '')::smallint, idade),
    genero        = coalesce(nullif(p_dados ->> 'genero', ''), genero),
    na_comunidade = coalesce((p_dados ->> 'na_comunidade')::boolean, na_comunidade),
    tipo          = case when coalesce(p_egresso, false) then 'externo' else tipo end,
    egresso       = egresso or coalesce(p_egresso, false)
  where id = v_p.id
  returning * into v_p;

  return jsonb_build_object('primeiro_nome', split_part(v_p.nome, ' ', 1), 'email', v_p.email, 'egresso', v_p.egresso);
end $$;

revoke execute on function
  public.meu_cadastro(text, text), public.atualizar_cadastro_publico(text, text, jsonb, text, boolean)
  from public;
grant execute on function
  public.meu_cadastro(text, text), public.atualizar_cadastro_publico(text, text, jsonb, text, boolean)
  to anon, authenticated;
