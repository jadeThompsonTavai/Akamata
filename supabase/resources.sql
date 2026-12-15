-- Adds the "Useful Resources" links to each pathway. Run once in the Supabase SQL editor.
alter table pathways add column if not exists resources jsonb not null default '[]'::jsonb;
