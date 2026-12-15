// Seletor de armazenamento. Sem SUPABASE_URL no .env, usa a memória (dados somem ao reiniciar).
// Quando o banco estiver pronto, basta preencher o .env: nada mais muda no projeto.
module.exports = process.env.SUPABASE_URL ? require('./store.supabase') : require('./store.memory');
