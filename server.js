require('dotenv').config();
const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use('/api', require('./src/routes/api'));
app.use(express.static(path.join(__dirname, 'public')));

const page = (f) => (req, res) => res.sendFile(path.join(__dirname, 'public', f));
app.get('/', page('index.html'));
app.get('/olimpiada/:id', page('olimpiada.html'));
app.get('/calendario', page('calendario.html'));
app.get('/docente/login', page('docente-login.html'));
app.get('/docente/cadastro', page('docente-cadastro.html'));
app.get('/docente/analise', page('docente-analise.html'));
app.get('/docente', page('docente.html'));

// Erros inesperados (ex.: falha de conexão com o Supabase)
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ message: 'Erro interno. Tente novamente em instantes.' });
});

app.listen(PORT, () => console.log(`Servidor rodando em http://localhost:${PORT}`));