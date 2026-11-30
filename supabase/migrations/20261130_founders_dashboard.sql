-- Dashboard interno dos founders: CRM de prospecção de municípios +
-- métricas agregadas globais. Senha única compartilhada entre founders.

-- ============ TABELA DE CRM ============
create table if not exists public.cidades_prospeccao (
  slug          text primary key,
  nome          text not null,
  uf            text not null,
  status        text not null default 'contato'
                check (status in ('contato', 'negociando', 'fechada', 'descartada')),
  lat           double precision,
  lng           double precision,
  responsavel   text,
  notas         text,
  contato_em    timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

alter table public.cidades_prospeccao enable row level security;
-- Sem políticas: só acessível via funções abaixo.

-- ============ AUTH DOS FOUNDERS ============
-- Tabela singleton — só uma linha com a senha compartilhada em hash bcrypt.
create table if not exists public.founders_auth (
  id          smallint primary key default 1,
  codigo_hash text,
  atualizado_em timestamptz not null default now(),
  constraint founders_auth_singleton check (id = 1)
);

alter table public.founders_auth enable row level security;
-- Sem políticas: só acessível via funções SECURITY DEFINER abaixo.

insert into public.founders_auth (id) values (1) on conflict (id) do nothing;

-- ============ VERIFICADOR DE SENHA (interno) ============
create or replace function public._founders_valid(p_codigo text)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
declare h text;
begin
  select codigo_hash into h from public.founders_auth where id = 1;
  if h is null then
    perform pg_sleep(1);
    return false;
  end if;
  if h = crypt(upper(trim(p_codigo)), h) then
    return true;
  end if;
  perform pg_sleep(1);
  return false;
end;
$$;

revoke all on function public._founders_valid(text) from public;

-- ============ PAINEL DOS FOUNDERS ============
create or replace function public.painel_founders(p_codigo text)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not public._founders_valid(p_codigo) then
    return json_build_object('ok', false);
  end if;

  return json_build_object(
    'ok', true,
    'atualizado_em', now(),
    -- Totais globais (todos os municípios + sem cidade)
    'totais_globais', (
      select json_build_object(
        'acessos',      count(*) filter (where tipo = 'acesso'),
        'termometros',  count(*) filter (where tipo in ('termometro','termometro_familia')),
        'cadastros',    count(*) filter (where tipo = 'cadastro'),
        'modulos',      count(*) filter (where tipo = 'modulo_concluido'),
        'certificados', count(*) filter (where tipo = 'certificado'))
      from public.eventos_municipio),
    -- Contador por status do CRM
    'por_status', (
      select json_object_agg(status, total) from (
        select status, count(*) as total
        from public.cidades_prospeccao group by status) s),
    -- Lista completa de cidades do CRM, com totais vindos de eventos_municipio
    -- (quando o slug coincide com um município ativo no painel público).
    'cidades', (
      select json_agg(json_build_object(
        'slug', cp.slug,
        'nome', cp.nome,
        'uf', cp.uf,
        'status', cp.status,
        'lat', cp.lat,
        'lng', cp.lng,
        'responsavel', cp.responsavel,
        'notas', cp.notas,
        'contato_em', cp.contato_em,
        'atualizado_em', cp.atualizado_em,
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
      from public.cidades_prospeccao cp)
  );
end;
$$;

revoke all on function public.painel_founders(text) from public;
grant execute on function public.painel_founders(text) to anon, authenticated;

-- ============ CRUD (todos exigem senha) ============
create or replace function public.founders_add_cidade(
  p_codigo text, p_slug text, p_nome text, p_uf text,
  p_status text default 'contato',
  p_lat double precision default null, p_lng double precision default null,
  p_responsavel text default null, p_notas text default null)
returns json
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public._founders_valid(p_codigo) then
    return json_build_object('ok', false, 'erro', 'senha');
  end if;
  insert into public.cidades_prospeccao
    (slug, nome, uf, status, lat, lng, responsavel, notas)
  values
    (lower(trim(p_slug)), trim(p_nome), upper(trim(p_uf)),
     coalesce(p_status, 'contato'), p_lat, p_lng,
     nullif(trim(coalesce(p_responsavel,'')), ''),
     nullif(trim(coalesce(p_notas,'')), ''))
  on conflict (slug) do nothing;
  return json_build_object('ok', true);
end;
$$;

create or replace function public.founders_update_cidade(
  p_codigo text, p_slug text,
  p_status text default null,
  p_lat double precision default null, p_lng double precision default null,
  p_responsavel text default null, p_notas text default null)
returns json
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public._founders_valid(p_codigo) then
    return json_build_object('ok', false, 'erro', 'senha');
  end if;
  update public.cidades_prospeccao set
    status = coalesce(p_status, status),
    lat = coalesce(p_lat, lat),
    lng = coalesce(p_lng, lng),
    responsavel = coalesce(nullif(trim(coalesce(p_responsavel,'')), ''), responsavel),
    notas = coalesce(nullif(trim(coalesce(p_notas,'')), ''), notas),
    atualizado_em = now()
  where slug = lower(trim(p_slug));
  return json_build_object('ok', true);
end;
$$;

create or replace function public.founders_delete_cidade(p_codigo text, p_slug text)
returns json
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public._founders_valid(p_codigo) then
    return json_build_object('ok', false, 'erro', 'senha');
  end if;
  delete from public.cidades_prospeccao where slug = lower(trim(p_slug));
  return json_build_object('ok', true);
end;
$$;

revoke all on function public.founders_add_cidade(text,text,text,text,text,double precision,double precision,text,text) from public;
revoke all on function public.founders_update_cidade(text,text,text,double precision,double precision,text,text) from public;
revoke all on function public.founders_delete_cidade(text,text) from public;
grant execute on function public.founders_add_cidade(text,text,text,text,text,double precision,double precision,text,text) to anon, authenticated;
grant execute on function public.founders_update_cidade(text,text,text,double precision,double precision,text,text) to anon, authenticated;
grant execute on function public.founders_delete_cidade(text,text) to anon, authenticated;

-- ============ SEED DAS CIDADES ATUAIS ============
-- As 4 cidades que já são parceiras entram como 'fechada'.
-- Coordenadas aproximadas (lat, lng) das sedes municipais.
insert into public.cidades_prospeccao (slug, nome, uf, status, lat, lng) values
  ('sao-borja',  'São Borja',  'RS', 'fechada', -28.66, -56.00),
  ('uruguaiana', 'Uruguaiana', 'RS', 'fechada', -29.76, -57.09),
  ('itaara',     'Itaara',     'RS', 'fechada', -29.61, -53.77),
  ('quarai',     'Quaraí',     'RS', 'fechada', -30.38, -56.45)
on conflict (slug) do nothing;
