# Portal de Olimpíadas IFCE (Node + Express + Supabase)

1. `npm install`
2. Copie `.env.example` para `.env` e preencha `SUPABASE_URL`, `SUPABASE_KEY` (service_role) e `JWT_SECRET`.
3. No Supabase (SQL Editor) rode `schema.sql`.
4. `npm run seed` (olimpíadas de exemplo + conta da coordenação: coordenacao@ifce.edu.br / admin1234).
5. `npm start` → http://localhost:3000

Estrutura: `server.js` · `supabase.js` · `src/routes/api.js` (rotas e validações) · `src/data/store.js` (consultas ao Supabase) · `public/` (HTML, css/, js/) · `schema.sql` · `scripts/seed.js`

## Modo sem banco (padrão enquanto não houver `.env`)
Sem `SUPABASE_URL`, o projeto usa `src/data/store.memory.js` (dados somem ao reiniciar). Login de teste: coordenacao@ifce.edu.br / admin1234.
Para ligar o Supabase depois: preencha o `.env`, rode `schema.sql` e `npm run seed`. `src/data/store.js` passa a usar `store.supabase.js` sozinho.

## Publicação (hospedagem Node.js)
Variáveis de ambiente no serviço: `NODE_ENV=production`, `SUPABASE_URL`, `SUPABASE_KEY` (service_role), `JWT_SECRET` (24+ caracteres). Comando de início: `npm start`.
Em produção o servidor não sobe se faltar alguma delas. Não envie o `.env` para o GitHub. Teste de saúde: `/health`.

## Cadastro e gestão de docentes
- O portal **não envia e-mails**. O professor se cadastra e a coordenação confere nome, SIAPE e e-mail antes de aprovar (aba Aprovações).
- A aba **Docentes** (somente coordenação) permite revogar/reativar acesso, mudar perfil e excluir contas.
- Rode no Supabase o bloco "Gestão de docentes" do `schema.sql`.

## Recuperação de senha (por e-mail)
Docentes usam "Esqueceu a senha?" na tela de login: o servidor envia um link válido por 1 hora (uso único). Trocar a senha derruba os logins antigos.
Variáveis: ver `.env.example` (SMTP_*, MAIL_FROM, APP_URL). Em desenvolvimento, sem SMTP, o link aparece no terminal. Rode o bloco "Recuperação de senha" do `schema.sql`.

## Envio de e-mail no Render gratuito
O plano gratuito do Render bloqueia SMTP (portas 465/587). Use o Google Apps Script (`apps-script/Code.gs`) ou a API do Brevo; veja `.env.example`.
