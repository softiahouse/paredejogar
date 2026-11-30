-- Dashboard dos founders — expansão: tarefas, horas trabalhadas e agenda.
-- Membros fixos (validados no check): Paulo, Marcelo, Joyce, José.

-- ============ MEMBRO (enum textual com check) ============
-- Simples, sem tabela separada: lista fixa de membros autorizados.

-- ============ TABELA: TAREFAS ============
create table if not exists public.tarefas_founders (
  id             bigint generated always as identity primary key,
  titulo         text not null,
  descricao      text,
  status         text not null default 'a_fazer'
                 check (status in ('a_fazer','em_andamento','feita','bloqueada')),
  prioridade     text not null default 'media'
                 check (prioridade in ('baixa','media','alta')),
  responsavel    text not null
                 check (responsavel in ('Paulo','Marcelo','Joyce','José')),
  cidade_slug    text references public.cidades_prospeccao(slug) on delete set null,
  prazo          date,
  criada_em      timestamptz not null default now(),
  concluida_em   timestamptz
);

create index if not exists tarefas_founders_status on public.tarefas_founders (status);
create index if not exists tarefas_founders_responsavel on public.tarefas_founders (responsavel);
create index if not exists tarefas_founders_cidade on public.tarefas_founders (cidade_slug);

alter table public.tarefas_founders enable row level security;
-- Sem políticas: acessível apenas via funções SECURITY DEFINER abaixo.

-- ============ TABELA: HORAS TRABALHADAS ============
create table if not exists public.horas_trabalhadas (
  id            bigint generated always as identity primary key,
  data          date not null default current_date,
  horas         numeric(5,2) not null check (horas > 0 and horas <= 24),
  descricao     text not null,
  responsavel   text not null
                check (responsavel in ('Paulo','Marcelo','Joyce','José')),
  tarefa_id     bigint references public.tarefas_founders(id) on delete set null,
  cidade_slug   text references public.cidades_prospeccao(slug) on delete set null,
  criada_em     timestamptz not null default now()
);

create index if not exists horas_trabalhadas_data on public.horas_trabalhadas (data desc);
create index if not exists horas_trabalhadas_responsavel on public.horas_trabalhadas (responsavel);
create index if not exists horas_trabalhadas_cidade on public.horas_trabalhadas (cidade_slug);

alter table public.horas_trabalhadas enable row level security;

-- ============ TABELA: AGENDA ============
create table if not exists public.agenda_founders (
  id             bigint generated always as identity primary key,
  data_hora      timestamptz not null,
  tipo           text not null default 'reuniao'
                 check (tipo in ('reuniao','ligacao','visita','email','outro')),
  titulo         text not null,
  participantes  text[] default '{}',  -- lista livre de nomes (prefeitura, secretário, etc)
  cidade_slug    text references public.cidades_prospeccao(slug) on delete set null,
  responsavel    text not null
                 check (responsavel in ('Paulo','Marcelo','Joyce','José')),
  status         text not null default 'agendado'
                 check (status in ('agendado','feito','cancelado','remarcado')),
  resultado      text,
  criada_em      timestamptz not null default now()
);

create index if not exists agenda_founders_data on public.agenda_founders (data_hora);
create index if not exists agenda_founders_responsavel on public.agenda_founders (responsavel);
create index if not exists agenda_founders_cidade on public.agenda_founders (cidade_slug);

alter table public.agenda_founders enable row level security;

-- ============ ATUALIZA painel_founders PRA RETORNAR TUDO ============
create or replace function public.painel_founders(p_codigo text)
returns json language plpgsql security definer
set search_path = public, extensions as $$
begin
  if not public._founders_valid(p_codigo) then
    return json_build_object('ok', false);
  end if;
  return json_build_object(
    'ok', true,
    'atualizado_em', now(),
    'membros', array['Paulo','Marcelo','Joyce','José'],
    'totais_globais', (
      select json_build_object(
        'acessos',      count(*) filter (where tipo = 'acesso'),
        'termometros',  count(*) filter (where tipo in ('termometro','termometro_familia')),
        'cadastros',    count(*) filter (where tipo = 'cadastro'),
        'modulos',      count(*) filter (where tipo = 'modulo_concluido'),
        'certificados', count(*) filter (where tipo = 'certificado'))
      from public.eventos_municipio),
    'por_status', (
      select json_object_agg(status, total) from (
        select status, count(*) as total
        from public.cidades_prospeccao group by status) s),
    'cidades', (
      select json_agg(json_build_object(
        'slug', cp.slug, 'nome', cp.nome, 'uf', cp.uf,
        'status', cp.status, 'lat', cp.lat, 'lng', cp.lng,
        'responsavel', cp.responsavel, 'notas', cp.notas,
        'contato_em', cp.contato_em, 'atualizado_em', cp.atualizado_em,
        'tem_painel', exists (select 1 from public.municipios m
                              where m.slug = cp.slug and m.ativo),
        'totais', (
          select json_build_object(
            'acessos',      count(*) filter (where tipo = 'acesso'),
            'cadastros',    count(*) filter (where tipo = 'cadastro'),
            'modulos',      count(*) filter (where tipo = 'modulo_concluido'),
            'certificados', count(*) filter (where tipo = 'certificado'))
          from public.eventos_municipio where cidade = cp.slug))
        order by cp.nome)
      from public.cidades_prospeccao cp),
    'tarefas', (
      select coalesce(json_agg(json_build_object(
        'id', t.id, 'titulo', t.titulo, 'descricao', t.descricao,
        'status', t.status, 'prioridade', t.prioridade,
        'responsavel', t.responsavel, 'cidade_slug', t.cidade_slug,
        'prazo', t.prazo, 'criada_em', t.criada_em, 'concluida_em', t.concluida_em)
        order by
          case t.status
            when 'em_andamento' then 1
            when 'a_fazer' then 2
            when 'bloqueada' then 3
            when 'feita' then 4 end,
          case t.prioridade when 'alta' then 1 when 'media' then 2 when 'baixa' then 3 end,
          t.criada_em desc), '[]'::json)
      from public.tarefas_founders t),
    'horas', (
      select coalesce(json_agg(json_build_object(
        'id', h.id, 'data', h.data, 'horas', h.horas,
        'descricao', h.descricao, 'responsavel', h.responsavel,
        'tarefa_id', h.tarefa_id, 'cidade_slug', h.cidade_slug,
        'criada_em', h.criada_em) order by h.data desc, h.id desc), '[]'::json)
      from public.horas_trabalhadas h
      where h.data >= current_date - interval '120 days'),
    'horas_resumo', (
      select coalesce(json_agg(json_build_object(
        'responsavel', responsavel,
        'horas_30d', horas_30d,
        'horas_total', horas_total)), '[]'::json)
      from (
        select
          responsavel,
          coalesce(sum(horas) filter (where data >= current_date - interval '30 days'), 0) as horas_30d,
          coalesce(sum(horas), 0) as horas_total
        from public.horas_trabalhadas
        group by responsavel
        order by horas_30d desc) r),
    'agenda', (
      select coalesce(json_agg(json_build_object(
        'id', a.id, 'data_hora', a.data_hora, 'tipo', a.tipo,
        'titulo', a.titulo, 'participantes', a.participantes,
        'cidade_slug', a.cidade_slug, 'responsavel', a.responsavel,
        'status', a.status, 'resultado', a.resultado,
        'criada_em', a.criada_em) order by a.data_hora desc), '[]'::json)
      from public.agenda_founders a
      where a.data_hora >= now() - interval '60 days')
  );
end;
$$;
revoke all on function public.painel_founders(text) from public;
grant execute on function public.painel_founders(text) to anon, authenticated;

-- ============ CRUD: TAREFAS ============
create or replace function public.founders_tarefa_add(
  p_codigo text, p_titulo text, p_responsavel text,
  p_descricao text default null, p_status text default 'a_fazer',
  p_prioridade text default 'media', p_cidade_slug text default null,
  p_prazo date default null)
returns json language plpgsql security definer
set search_path = public as $$
declare novo_id bigint;
begin
  if not public._founders_valid(p_codigo) then return json_build_object('ok', false, 'erro', 'senha'); end if;
  insert into public.tarefas_founders (titulo, descricao, status, prioridade, responsavel, cidade_slug, prazo)
  values (trim(p_titulo), nullif(trim(coalesce(p_descricao,'')),''),
          coalesce(p_status,'a_fazer'), coalesce(p_prioridade,'media'),
          trim(p_responsavel), nullif(trim(coalesce(p_cidade_slug,'')),''), p_prazo)
  returning id into novo_id;
  return json_build_object('ok', true, 'id', novo_id);
end;
$$;

create or replace function public.founders_tarefa_update(
  p_codigo text, p_id bigint,
  p_titulo text default null, p_descricao text default null,
  p_status text default null, p_prioridade text default null,
  p_responsavel text default null, p_cidade_slug text default null,
  p_prazo date default null)
returns json language plpgsql security definer
set search_path = public as $$
begin
  if not public._founders_valid(p_codigo) then return json_build_object('ok', false, 'erro', 'senha'); end if;
  update public.tarefas_founders set
    titulo = coalesce(nullif(trim(coalesce(p_titulo,'')),''), titulo),
    descricao = coalesce(nullif(trim(coalesce(p_descricao,'')),''), descricao),
    status = coalesce(p_status, status),
    prioridade = coalesce(p_prioridade, prioridade),
    responsavel = coalesce(p_responsavel, responsavel),
    cidade_slug = coalesce(p_cidade_slug, cidade_slug),
    prazo = coalesce(p_prazo, prazo),
    concluida_em = case
      when coalesce(p_status, status) = 'feita' and concluida_em is null then now()
      when coalesce(p_status, status) != 'feita' then null
      else concluida_em end
  where id = p_id;
  return json_build_object('ok', true);
end;
$$;

create or replace function public.founders_tarefa_delete(p_codigo text, p_id bigint)
returns json language plpgsql security definer
set search_path = public as $$
begin
  if not public._founders_valid(p_codigo) then return json_build_object('ok', false, 'erro', 'senha'); end if;
  delete from public.tarefas_founders where id = p_id;
  return json_build_object('ok', true);
end;
$$;

-- ============ CRUD: HORAS ============
create or replace function public.founders_hora_add(
  p_codigo text, p_horas numeric, p_descricao text, p_responsavel text,
  p_data date default null, p_tarefa_id bigint default null,
  p_cidade_slug text default null)
returns json language plpgsql security definer
set search_path = public as $$
declare novo_id bigint;
begin
  if not public._founders_valid(p_codigo) then return json_build_object('ok', false, 'erro', 'senha'); end if;
  insert into public.horas_trabalhadas (data, horas, descricao, responsavel, tarefa_id, cidade_slug)
  values (coalesce(p_data, current_date), p_horas, trim(p_descricao), trim(p_responsavel),
          p_tarefa_id, nullif(trim(coalesce(p_cidade_slug,'')),''))
  returning id into novo_id;
  return json_build_object('ok', true, 'id', novo_id);
end;
$$;

create or replace function public.founders_hora_delete(p_codigo text, p_id bigint)
returns json language plpgsql security definer
set search_path = public as $$
begin
  if not public._founders_valid(p_codigo) then return json_build_object('ok', false, 'erro', 'senha'); end if;
  delete from public.horas_trabalhadas where id = p_id;
  return json_build_object('ok', true);
end;
$$;

-- ============ CRUD: AGENDA ============
create or replace function public.founders_agenda_add(
  p_codigo text, p_data_hora timestamptz, p_titulo text, p_responsavel text,
  p_tipo text default 'reuniao', p_participantes text[] default '{}',
  p_cidade_slug text default null, p_status text default 'agendado',
  p_resultado text default null)
returns json language plpgsql security definer
set search_path = public as $$
declare novo_id bigint;
begin
  if not public._founders_valid(p_codigo) then return json_build_object('ok', false, 'erro', 'senha'); end if;
  insert into public.agenda_founders (data_hora, tipo, titulo, participantes, cidade_slug, responsavel, status, resultado)
  values (p_data_hora, coalesce(p_tipo,'reuniao'), trim(p_titulo),
          coalesce(p_participantes, '{}'),
          nullif(trim(coalesce(p_cidade_slug,'')),''),
          trim(p_responsavel), coalesce(p_status,'agendado'),
          nullif(trim(coalesce(p_resultado,'')),''))
  returning id into novo_id;
  return json_build_object('ok', true, 'id', novo_id);
end;
$$;

create or replace function public.founders_agenda_update(
  p_codigo text, p_id bigint,
  p_data_hora timestamptz default null, p_titulo text default null,
  p_tipo text default null, p_participantes text[] default null,
  p_cidade_slug text default null, p_responsavel text default null,
  p_status text default null, p_resultado text default null)
returns json language plpgsql security definer
set search_path = public as $$
begin
  if not public._founders_valid(p_codigo) then return json_build_object('ok', false, 'erro', 'senha'); end if;
  update public.agenda_founders set
    data_hora = coalesce(p_data_hora, data_hora),
    titulo = coalesce(nullif(trim(coalesce(p_titulo,'')),''), titulo),
    tipo = coalesce(p_tipo, tipo),
    participantes = coalesce(p_participantes, participantes),
    cidade_slug = coalesce(p_cidade_slug, cidade_slug),
    responsavel = coalesce(p_responsavel, responsavel),
    status = coalesce(p_status, status),
    resultado = coalesce(nullif(trim(coalesce(p_resultado,'')),''), resultado)
  where id = p_id;
  return json_build_object('ok', true);
end;
$$;

create or replace function public.founders_agenda_delete(p_codigo text, p_id bigint)
returns json language plpgsql security definer
set search_path = public as $$
begin
  if not public._founders_valid(p_codigo) then return json_build_object('ok', false, 'erro', 'senha'); end if;
  delete from public.agenda_founders where id = p_id;
  return json_build_object('ok', true);
end;
$$;

-- ============ PERMISSÕES ============
revoke all on function public.founders_tarefa_add(text,text,text,text,text,text,text,date) from public;
revoke all on function public.founders_tarefa_update(text,bigint,text,text,text,text,text,text,date) from public;
revoke all on function public.founders_tarefa_delete(text,bigint) from public;
revoke all on function public.founders_hora_add(text,numeric,text,text,date,bigint,text) from public;
revoke all on function public.founders_hora_delete(text,bigint) from public;
revoke all on function public.founders_agenda_add(text,timestamptz,text,text,text,text[],text,text,text) from public;
revoke all on function public.founders_agenda_update(text,bigint,timestamptz,text,text,text[],text,text,text,text) from public;
revoke all on function public.founders_agenda_delete(text,bigint) from public;

grant execute on function public.founders_tarefa_add(text,text,text,text,text,text,text,date) to anon, authenticated;
grant execute on function public.founders_tarefa_update(text,bigint,text,text,text,text,text,text,date) to anon, authenticated;
grant execute on function public.founders_tarefa_delete(text,bigint) to anon, authenticated;
grant execute on function public.founders_hora_add(text,numeric,text,text,date,bigint,text) to anon, authenticated;
grant execute on function public.founders_hora_delete(text,bigint) to anon, authenticated;
grant execute on function public.founders_agenda_add(text,timestamptz,text,text,text,text[],text,text,text) to anon, authenticated;
grant execute on function public.founders_agenda_update(text,bigint,timestamptz,text,text,text[],text,text,text,text) to anon, authenticated;
grant execute on function public.founders_agenda_delete(text,bigint) to anon, authenticated;
