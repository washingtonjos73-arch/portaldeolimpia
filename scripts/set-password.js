// Uso: npm run senha -- email@ifce.edu.br NovaSenhaAqui
require('dotenv').config();
const bcrypt = require('bcryptjs');
const supabase = require('../supabase');
const [email, senha] = process.argv.slice(2);
(async () => {
  if (!email || !senha) throw new Error('Informe o e-mail e a nova senha. Ex.: npm run senha -- coordenacao@ifce.edu.br MinhaSenhaForte123');
  if (senha.length < 8) throw new Error('A nova senha deve ter ao menos 8 caracteres.');
  const { data, error } = await supabase.from('docentes').update({ senha_hash: bcrypt.hashSync(senha, 10) }).ilike('email', email).select('email');
  if (error) throw error;
  if (!data.length) throw new Error('Nenhum docente encontrado com esse e-mail.');
  console.log('Senha atualizada para ' + data[0].email);
})().catch((e) => { console.error('Falha:', e.message); process.exit(1); });
