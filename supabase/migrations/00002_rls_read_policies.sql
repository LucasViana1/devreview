-- Habilita RLS e permite leitura pública nas 4 tabelas
-- Escrita fica restrita à service_role (usada pelo MCP server via SUPABASE_SECRET_KEY, que ignora RLS)

alter table teams enable row level security;
alter table review_rules enable row level security;
alter table review_history enable row level security;
alter table adrs enable row level security;

create policy "Allow public read" on teams for select using (true);
create policy "Allow public read" on review_rules for select using (true);
create policy "Allow public read" on review_history for select using (true);
create policy "Allow public read" on adrs for select using (true);
