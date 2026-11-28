-- Novo município parceiro: Quaraí (RS). O código de acesso é definido à parte.
insert into public.municipios (slug, nome, uf) values ('quarai', 'Quaraí', 'RS')
on conflict (slug) do nothing;
