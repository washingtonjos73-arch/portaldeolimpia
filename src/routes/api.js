const router = require('express').Router();
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const ExcelJS = require('exceljs');
const db = require('../data/store');
const TURMAS = require('../config/turmas');

// ---------- utilitários ----------
const SECRET = process.env.JWT_SECRET || 'dev-secret-troque-no-env';
const b64 = (s) => Buffer.from(s).toString('base64url');
const sign = (p) => { const body = b64(JSON.stringify(p)); return body + '.' + crypto.createHmac('sha256', SECRET).update(body).digest('base64url'); };
function verify(t = '') {
  const [body, sig] = t.split('.');
  if (!body || !sig) return null;
  const ok = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
  if (sig.length !== ok.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(ok))) return null;
  const p = JSON.parse(Buffer.from(body, 'base64url').toString());
  return p.exp > Date.now() ? p : null;
}
const onlyDigits = (s = '') => String(s).replace(/\D/g, '');
const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e || '');
const alunoEmail = (e) => /^[^\s@]+@aluno\.ifce\.edu\.br$/i.test(e || '');
const instEmail = (e) => /^[^\s@]+@ifce\.edu\.br$/i.test(e || '');
function cpfOk(c) {
  c = onlyDigits(c);
  if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
  for (const n of [9, 10]) { let s = 0; for (let i = 0; i < n; i++) s += +c[i] * (n + 1 - i); if (((s * 10) % 11) % 10 !== +c[n]) return false; }
  return true;
}
const fail = (res, code, message, errors) => res.status(code).json({ message, errors });
const pub = (d) => ({ id: d.id, nome: d.nome, email: d.email, siape: d.siape, campus: d.campus, perfil: d.perfil, status: d.status, data: d.data });

async function auth(req, res, next) {
  const p = verify((req.headers.authorization || '').replace('Bearer ', ''));
  const u = p && (await db.getDocente(p.id));
  if (!u || u.status !== 'aprovado') return fail(res, 401, 'Sessão expirada. Faça login novamente.');
  req.user = u; next();
}
const coord = (req, res, next) => (req.user.perfil === 'Coordenação' ? next() : fail(res, 403, 'Apenas a coordenação pode fazer isso.'));

// ---------- Público ----------
router.get('/turmas', (req, res) => res.json(TURMAS));
router.get('/olimpiadas', async (req, res) => {
  const { q = '', area = '', status = '' } = req.query, t = q.toLowerCase();
  const todas = await db.listOlimpiadas();
  res.json({ total: todas.length, areas: [...new Set(todas.map((o) => o.eixo))],
    itens: todas.filter((o) => (!t || o.sigla.toLowerCase().includes(t) || o.nome.toLowerCase().includes(t)) && (!area || o.eixo === area) && (!status || o.status === status)) });
});
router.get('/olimpiadas/:id', async (req, res) => {
  const o = await db.getOlimpiada(req.params.id);
  o ? res.json(o) : fail(res, 404, 'Olimpíada não encontrada.');
});
router.post('/olimpiadas/:id/inscricoes', async (req, res) => {
  const o = await db.getOlimpiada(req.params.id);
  if (!o) return fail(res, 404, 'Olimpíada não encontrada.');
  if (o.status !== 'aberta') return fail(res, 400, 'As inscrições não estão abertas.');
  const b = req.body, e = {};
  if (!b.nome || b.nome.trim().split(/\s+/).length < 2) e.nome = 'Informe o nome completo.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.nascimento || '')) e.nascimento = 'Data inválida.';
  if (!cpfOk(b.cpf)) e.cpf = 'CPF inválido.';
  if (!alunoEmail(b.email)) e.email = 'Use seu e-mail institucional @aluno.ifce.edu.br.';
  if (onlyDigits(b.telefone).length < 10) e.telefone = 'Telefone inválido.';
  if (!TURMAS.includes(b.turma)) e.turma = 'Selecione o curso e o ano.';
  const letra = (b.turmaLetra || '').trim().toUpperCase();
  if (TURMAS.includes(b.turma) && !/^[A-Z0-9]{1,3}$/.test(letra)) e.turma = 'Informe a letra da turma (ex.: A, B, C).';
  if (o.exigeEquipe && !(b.equipe || '').trim()) e.equipe = 'Informe o nome da equipe e membros.';
  if (!b.consentimento) e.consentimento = 'É necessário autorizar o uso dos dados.';
  if (Object.keys(e).length) return fail(res, 422, 'Corrija os campos destacados.', e);
  const c = onlyDigits(b.cpf), cpf = `${c.slice(0, 3)}.${c.slice(3, 6)}.${c.slice(6, 9)}-${c.slice(9)}`;
  if (await db.cpfJaInscrito(o.id, cpf)) return fail(res, 409, 'Já existe uma pré-inscrição com este CPF nesta olimpíada.', { cpf: 'CPF já inscrito.' });
  const n = await db.createInscricao({ olimpiadaId: o.id, nome: b.nome.trim(), nascimento: b.nascimento, cpf, email: b.email.trim(), telefone: b.telefone.trim(), turma: `${b.turma} — Turma ${letra}`, equipe: (b.equipe || '').trim() });
  res.status(201).json({ olimpiada: `${o.sigla} — ${o.nome}`, estudante: n.nome, turma: n.turma, status: 'Aguardando efetivação docente' });
});

// ---------- Docente: acesso ----------
router.post('/docente/login', async (req, res) => {
  const { email = '', senha = '' } = req.body;
  const d = await db.getDocenteByEmail(email.trim());
  if (!d || !bcrypt.compareSync(senha, d.senha)) return fail(res, 401, 'E-mail ou senha incorretos.');
  if (d.status !== 'aprovado') return fail(res, 403, 'Seu cadastro ainda aguarda aprovação.', { pendente: true, email: d.email });
  res.json({ token: sign({ id: d.id, exp: Date.now() + 8 * 3600e3 }), docente: pub(d) });
});
router.post('/docente/logout', (req, res) => res.json({ ok: true })); // token sem estado: o front descarta
router.post('/docente/cadastro', async (req, res) => {
  const b = req.body, e = {};
  if (!b.nome || b.nome.trim().length < 5) e.nome = 'Informe o nome completo.';
  if (!/^\d{6,8}$/.test(onlyDigits(b.siape))) e.siape = 'Matrícula SIAPE inválida.';
  if (!instEmail(b.email)) e.email = 'Use seu e-mail @ifce.edu.br.';
  if ((b.senha || '').length < 8) e.senha = 'A senha deve ter ao menos 8 caracteres.';
  if (b.senha !== b.confirmar) e.confirmar = 'As senhas não conferem.';
  if (!['Professor Orientador', 'Coordenação'].includes(b.perfil)) e.perfil = 'Perfil inválido.';
  if (Object.keys(e).length) return fail(res, 422, 'Corrija os campos destacados.', e);
  if (await db.getDocenteByEmail(b.email.trim())) return fail(res, 409, 'Este e-mail já possui cadastro.', { email: 'E-mail já cadastrado.' });
  // Próximo passo: enviar e-mail de confirmação (ex.: Supabase Auth) antes de listar na aprovação.
  const d = await db.createDocente({ nome: b.nome.trim(), email: b.email.trim().toLowerCase(), siape: onlyDigits(b.siape), campus: b.campus, perfil: b.perfil, senha: bcrypt.hashSync(b.senha, 10) });
  res.status(201).json(pub(d));
});
router.get('/docente/status', async (req, res) => {
  const d = await db.getDocenteByEmail((req.query.email || '').trim());
  d ? res.json(pub(d)) : fail(res, 404, 'Cadastro não encontrado.');
});
router.get('/docente/me', auth, (req, res) => res.json(pub(req.user)));

// ---------- Docente: painel ----------
router.get('/docente/inscritos', auth, async (req, res) => {
  const { olimpiada = '', turma = '', q = '' } = req.query, t = q.toLowerCase(), td = onlyDigits(q);
  const todos = await db.listInscricoes({ olimpiada });
  res.json({ itens: todos.filter((i) => (!turma || i.turma.startsWith(turma)) && (!t || i.nome.toLowerCase().includes(t) || (td && onlyDigits(i.cpf).includes(td)))) });
});
router.delete('/docente/inscritos/:id', auth, async (req, res) => { await db.deleteInscricao(req.params.id); res.json({ ok: true }); });
router.get('/docente/contagens', auth, async (req, res) => res.json(await db.contagens()));
router.get('/docente/exportar', auth, async (req, res) => {
  const { olimpiada = '' } = req.query;
  const [lista, olims] = await Promise.all([db.listInscricoes({ olimpiada }), db.listOlimpiadas()]);
  const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet('Inscritos');
  ws.columns = [['Olimpíada', 'olimp', 28], ['Nome completo', 'nome', 34], ['Nascimento', 'nascimento', 14], ['CPF', 'cpf', 16], ['Curso / Turma', 'turma', 40],
    ['E-mail', 'email', 34], ['Telefone', 'telefone', 18], ['Equipe', 'equipe', 28], ['Data da inscrição', 'data', 18]].map(([header, key, width]) => ({ header, key, width }));
  ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F2A3F' } };
  const f = (d) => (d || '').split('-').reverse().join('/');
  lista.forEach((i) => ws.addRow({ ...i, olimp: (olims.find((o) => o.id === i.olimpiadaId) || {}).sigla || i.olimpiadaId, nascimento: f(i.nascimento), data: f(i.data) }));
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="inscritos-${olimpiada || 'todas'}.xlsx"`);
  await wb.xlsx.write(res); res.end();
});

const campos = (b) => ({ sigla: (b.sigla || '').trim(), nome: (b.nome || '').trim(), eixo: b.eixo, status: b.status, modalidade: b.modalidade, participacao: b.participacao,
  fases: b.fases, prazo: b.prazo || '', prova: b.prova || '', resultado: b.resultado || '—', publico: b.publico || '', exigeEquipe: !!b.exigeEquipe,
  docs: (b.docs || []).filter((d) => d.titulo && d.url) });
const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
router.post('/docente/olimpiadas', auth, async (req, res) => {
  const o = campos(req.body);
  if (!o.sigla || !o.nome) return fail(res, 422, 'Sigla e nome são obrigatórios.');
  o.id = slug(o.sigla) || crypto.randomUUID().slice(0, 8);
  if (await db.getOlimpiada(o.id)) o.id += '-' + crypto.randomUUID().slice(0, 4);
  res.status(201).json(await db.createOlimpiada(o));
});
router.put('/docente/olimpiadas/:id', auth, async (req, res) => {
  const atual = await db.getOlimpiada(req.params.id);
  if (!atual) return fail(res, 404, 'Olimpíada não encontrada.');
  const o = campos({ ...atual, ...req.body });
  if (!o.sigla || !o.nome) return fail(res, 422, 'Sigla e nome são obrigatórios.');
  res.json(await db.updateOlimpiada(atual.id, o));
});
router.delete('/docente/olimpiadas/:id', auth, async (req, res) => { await db.deleteOlimpiada(req.params.id); res.json({ ok: true }); });

// ---------- Aprovações (coordenação) ----------
router.get('/docente/aprovacoes', auth, coord, async (req, res) => res.json((await db.listPendentes()).map(pub)));
router.post('/docente/aprovacoes/:id/:acao', auth, coord, async (req, res) => {
  const { id, acao } = req.params;
  if (acao === 'aprovar') await db.aprovarDocente(id);
  else if (acao === 'recusar') await db.removerDocente(id);
  else return fail(res, 400, 'Ação inválida.');
  res.json({ ok: true });
});

router.use((req, res) => fail(res, 404, 'Rota não encontrada.'));
module.exports = router;
