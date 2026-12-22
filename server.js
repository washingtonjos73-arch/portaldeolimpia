require('dotenv').config();
const express = require('express');
const path = require('path');

const PROD = process.env.NODE_ENV === 'production';
// Em produção o servidor se recusa a subir mal configurado (evita rodar em memória ou com segredo padrão).
if (PROD) {
  const falta = ['SUPABASE_URL', 'SUPABASE_KEY', 'JWT_SECRET'].filter((k) => !process.env[k]);
  if (falta.length) { console.error('Configuração incompleta em produção. Defina: ' + falta.join(', ')); process.exit(1); }
  if (process.env.JWT_SECRET.length < 24) { console.error('JWT_SECRET muito curto: use ao menos 24 caracteres.'); process.exit(1); }
}

const app = express();
const PORT = process.env.PORT || 3000;

app.disable('x-powered-by');
app.set('trust proxy', 1); // atrás do proxy da hospedagem, para enxergar o IP real
app.use((req, res, next) => {
  res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()' });
  if (PROD) res.set('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
  next();
});
app.use(express.json({ limit: '100kb' }));
app.get('/health', (req, res) => res.json({ ok: true }));
app.use('/api', require('./src/routes/api'));
app.use(express.static(path.join(__dirname, 'public')));

const page = (f) => (req, res) => res.sendFile(path.join(__dirname, 'public', f));
app.get('/', page('index.html'));
app.get('/olimpiada/:id', page('olimpiada.html'));
app.get('/calendario', page('calendario.html'));
app.get('/mural', page('mural.html'));
app.get('/docente/login', page('docente-login.html'));
app.get('/docente/cadastro', page('docente-cadastro.html'));
app.get('/docente/analise', page('docente-analise.html'));
app.get('/docente/esqueci', page('docente-esqueci.html'));
app.get('/docente/redefinir', page('docente-redefinir.html'));
app.get('/docente', page('docente.html'));

app.use((err, req, res, next) => {
  if (err.type === 'entity.too.large') return res.status(413).json({ message: 'Arquivo muito grande (máximo 2 MB).' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'Requisição inválida.' });
  console.error(err);
  res.status(500).json({ message: 'Erro interno. Tente novamente em instantes.' });
});

if (PROD && !require('./src/services/mailer').pronto()) console.warn('AVISO: nenhum serviço de e-mail configurado (APPS_SCRIPT_URL e APPS_SCRIPT_SECRET, ou BREVO_API_KEY, ou SMTP_*). A recuperação de senha por e-mail ficará indisponível.');
app.listen(PORT, () => console.log(`Servidor rodando em http://localhost:${PORT}${PROD ? ' (produção)' : ''}`));
