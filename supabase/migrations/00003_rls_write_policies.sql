-- Libera escrita em review_rules para o cliente web (chave publishable/anon).
-- O app não tem auth: o CRUD de regras da tela `/regras` roda direto do navegador.
-- As demais tabelas seguem somente-leitura, com escrita restrita à service_role.

create policy "Allow public insert" on review_rules
  for insert to anon, authenticated with check (true);

create policy "Allow public update" on review_rules
  for update to anon, authenticated using (true) with check (true);

create policy "Allow public delete" on review_rules
  for delete to anon, authenticated using (true);
