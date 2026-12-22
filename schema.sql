-- Rode no Supabase: SQL Editor > New query. Pode rodar mais de uma vez.
-- Se a tabela "olimpiadas" já existir, os comandos abaixo apenas adicionam o que faltar.
create table if not exists olimpiadas (id text primary key);
alter table olimpiadas
  add column if not exists sigla text,
  add column if not exists nome text,
  add column if not exists eixo text,
  add column if not exists status text default 'breve',
  add column if not exists modalidade text,
  add column if not exists participacao text default 'Individual',
  add column if not exists fases text,
  add column if not exists prazo text,       -- 'AAAA-MM-DD' ou texto livre (ex.: 'Previsto: Junho')
  add column if not exists prova text,       -- idem (ex.: '10 a 14/06/2026')
  add column if not exists resultado text,
  add column if not exists publico text,
  add column if not exists exige_equipe boolean default false,
  add column if not exists docs jsonb default '[]'::jsonb,
  add column if not exists criado_em timestamptz default now();

create table if not exists inscricoes (
  id uuid primary key default gen_random_uuid(),
  olimpiada_id text not null references olimpiadas(id) on delete cascade,
  nome text not null, nascimento date not null, cpf text not null, email text not null,
  telefone text not null, turma text not null, equipe text,
  data_inscricao date default current_date, criado_em timestamptz default now(),
  unique (olimpiada_id, cpf)
);

create table if not exists docentes (
  id uuid primary key default gen_random_uuid(),
  nome text not null, email text not null unique, siape text not null, campus text not null,
  perfil text not null check (perfil in ('Professor Orientador','Coordenação')),
  senha_hash text not null, status text not null default 'pendente' check (status in ('pendente','aprovado')),
  criado_em timestamptz default now()
);

-- Só o servidor (chave service_role) acessa os dados; ninguém lê direto pelo navegador.
alter table olimpiadas enable row level security;
alter table inscricoes enable row level security;
alter table docentes enable row level security;

-- Imagem / logo da olimpíada (rode também, uma vez)
alter table olimpiadas add column if not exists imagem_url text;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('olimpiadas', 'olimpiadas', true, 2097152, array['image/png','image/jpeg','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 2097152, allowed_mime_types = array['image/png','image/jpeg','image/webp'];

-- Fases da olimpíada (quantas forem necessárias): lista de {nome, data}
alter table olimpiadas add column if not exists etapas jsonb default '[]'::jsonb;

-- Gestão de docentes: permite o status 'revogado' (rode uma vez)
alter table docentes drop constraint if exists docentes_status_check;
alter table docentes add constraint docentes_status_check check (status in ('pendente','aprovado','revogado'));
notify pgrst, 'reload schema';

-- Recuperação de senha por e-mail (rode uma vez)
alter table docentes
  add column if not exists token_reset text,
  add column if not exists token_reset_expira timestamptz;
notify pgrst, 'reload schema';

-- Mural de Honra (rode uma vez)
create table if not exists mural (
  id uuid primary key default gen_random_uuid(),
  titulo text not null, olimpiada text not null, ano int not null,
  medalha text not null check (medalha in ('ouro','prata','bronze','mencao')),
  curso text, turma text, frase text, foto_url text,
  visivel boolean not null default true, ordem int not null default 0,
  criado_em timestamptz default now()
);
alter table mural enable row level security; -- só o servidor (service_role) acessa
notify pgrst, 'reload schema';
