-- Novo município parceiro: Itaara (RS). O código de acesso é definido à parte.
insert into public.municipios (slug, nome, uf) values ('itaara', 'Itaara', 'RS')
on conflict (slug) do nothing;
