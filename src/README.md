# Portal de Olimpíadas IFCE (Node + Express + Supabase)

1. `npm install`
2. Copie `.env.example` para `.env` e preencha `SUPABASE_URL`, `SUPABASE_KEY` (service_role) e `JWT_SECRET`.
3. No Supabase (SQL Editor) rode `schema.sql`.
4. `npm run seed` (olimpíadas de exemplo + conta da coordenação: coordenacao@ifce.edu.br / admin1234).
5. `npm start` → http://localhost:3000

Estrutura: `server.js` · `supabase.js` · `src/routes/api.js` (rotas e validações) · `src/data/store.js` (consultas ao Supabase) · `public/` (HTML, css/, js/) · `schema.sql` · `scripts/seed.js`
