-- Painel da gestão pública: contagens anônimas por município.
-- Nenhuma tabela aqui guarda user_id, nome, e-mail ou respostas.

create extension if not exists pgcrypto with schema extensions;

-- Municípios parceiros. O código de acesso fica só como hash (bcrypt).
create table if not exists public.municipios (
  slug        text primary key,
  nome        text not null,
  uf          text not null,
  codigo_hash text,
  ativo       boolean not null default true,
  criado_em   timestamptz not null default now()
);

alter table public.municipios enable row level security;
-- Sem políticas: ninguém lê nem escreve direto. O site usa as funções abaixo.

-- Eventos anônimos: só cidade, tipo, módulo (quando houver) e data.
create table if not exists public.eventos_municipio (
  id        bigint generated always as identity primary key,
  cidade    text not null references public.municipios(slug) on delete cascade,
  tipo      text not null check (tipo in (
              'acesso', 'termometro', 'termometro_familia',
              'cadastro', 'modulo_concluido', 'certificado')),
  modulo    smallint check (modulo between 1 and 5),
  criado_em timestamptz not null default now()
);

create index if not exists eventos_municipio_cidade_data
  on public.eventos_municipio (cidade, criado_em);

alter table public.eventos_municipio enable row level security;

-- O site pode registrar eventos (só de municípios ativos), mas não pode ler.
drop policy if exists "registrar evento anonimo" on public.eventos_municipio;
create policy "registrar evento anonimo"
  on public.eventos_municipio
  for insert
  to anon, authenticated
  with check (
    exists (select 1 from public.municipios m where m.slug = cidade and m.ativo)
    and criado_em > now() - interval '5 minutes'
    and criado_em < now() + interval '5 minutes'
  );

grant insert on public.eventos_municipio to anon, authenticated;

-- Lista pública de municípios ativos (nome e UF), para o campo do cadastro.
create or replace function public.municipios_ativos()
returns table (slug text, nome text, uf text)
language sql
security definer
set search_path = public
as $$
  select slug, nome, uf from public.municipios where ativo order by nome;
$$;

grant execute on function public.municipios_ativos() to anon, authenticated;

-- Painel: confere o código e devolve apenas totais e séries mensais.
create or replace function public.painel_municipio(p_slug text, p_codigo text)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  m public.municipios;
  resultado json;
begin
  select * into m from public.municipios where slug = p_slug and ativo;
  if m.slug is null or m.codigo_hash is null
     or m.codigo_hash <> crypt(upper(trim(p_codigo)), m.codigo_hash) then
    perform pg_sleep(1); -- dificulta tentativas em massa
    return json_build_object('ok', false);
  end if;

  with meses as (
    select generate_series(
      date_trunc('month', now()) - interval '11 months',
      date_trunc('month', now()),
      interval '1 month') as mes
  ),
  serie as (
    select me.mes,
           count(e.id) filter (where e.tipo = 'acesso')             as acessos,
           count(e.id) filter (where e.tipo in ('termometro','termometro_familia')) as termometros,
           count(e.id) filter (where e.tipo = 'cadastro')           as cadastros,
           count(e.id) filter (where e.tipo = 'modulo_concluido')   as modulos,
           count(e.id) filter (where e.tipo = 'certificado')        as certificados
    from meses me
    left join public.eventos_municipio e
      on e.cidade = m.slug and date_trunc('month', e.criado_em) = me.mes
    group by me.mes
    order by me.mes
  )
  select json_build_object(
    'ok', true,
    'municipio', json_build_object('slug', m.slug, 'nome', m.nome, 'uf', m.uf),
    'atualizado_em', now(),
    'totais', (
      select json_build_object(
        'acessos',            count(*) filter (where tipo = 'acesso'),
        'termometros',        count(*) filter (where tipo = 'termometro'),
        'termometros_familia',count(*) filter (where tipo = 'termometro_familia'),
        'cadastros',          count(*) filter (where tipo = 'cadastro'),
        'modulos',            count(*) filter (where tipo = 'modulo_concluido'),
        'certificados',       count(*) filter (where tipo = 'certificado'))
      from public.eventos_municipio where cidade = m.slug),
    'modulos', (
      select json_agg(json_build_object('modulo', n, 'total',
        (select count(*) from public.eventos_municipio
          where cidade = m.slug and tipo = 'modulo_concluido' and modulo = n)) order by n)
      from generate_series(1, 5) as n),
    'serie', (select json_agg(json_build_object(
        'mes', to_char(mes, 'YYYY-MM'), 'acessos', acessos, 'termometros', termometros,
        'cadastros', cadastros, 'modulos', modulos, 'certificados', certificados)) from serie)
  ) into resultado;

  return resultado;
end;
$$;

revoke all on function public.painel_municipio(text, text) from public;
grant execute on function public.painel_municipio(text, text) to anon, authenticated;

-- Municípios iniciais (os códigos de acesso são definidos à parte, fora do repositório).
insert into public.municipios (slug, nome, uf) values
  ('sao-borja', 'São Borja', 'RS'),
  ('uruguaiana', 'Uruguaiana', 'RS')
on conflict (slug) do nothing;
