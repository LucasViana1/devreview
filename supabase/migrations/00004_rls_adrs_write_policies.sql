-- Libera escrita em adrs para o cliente web (chave publishable/anon).
-- Mesmo racional do 00003: o app não tem auth e o CRUD da tela `/adrs` roda direto do navegador.
-- As demais tabelas seguem somente-leitura, com escrita restrita à service_role.

create policy "Allow public insert" on adrs
  for insert to anon, authenticated with check (true);

create policy "Allow public update" on adrs
  for update to anon, authenticated using (true) with check (true);

create policy "Allow public delete" on adrs
  for delete to anon, authenticated using (true);
