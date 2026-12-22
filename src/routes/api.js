const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const ExcelJS = require('exceljs');
const db = require('../data/store');
const TURMAS = require('../config/turmas');
const { textoFases, ord } = require('../data/etapas');
const { ordenar } = require('../data/ordem');
const mailer = require('../services/mailer');

// ---------- utilitários ----------
if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) throw new Error('JWT_SECRET obrigatório em produção');
const SECRET = process.env.JWT_SECRET || 'dev-secret-troque-no-env'; // o padrão só vale em desenvolvimento

// Limite de tentativas de login erradas: 5 por e-mail+IP a cada 15 minutos
const falhas = new Map();
const chave = (req) => req.ip + '|' + String(req.body.email || '').toLowerCase();
const bloqueado = (k) => { const f = falhas.get(k); if (f && Date.now() - f.t > 15 * 60e3) { falhas.delete(k); return false; } return !!f && f.n >= 5; };
const registraFalha = (k) => { const f = falhas.get(k); falhas.set(k, { n: (f && Date.now() - f.t <= 15 * 60e3 ? f.n : 0) + 1, t: Date.now() }); };
setInterval(() => { for (const [k, f] of falhas) if (Date.now() - f.t > 15 * 60e3) falhas.delete(k); }, 10 * 60e3).unref();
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
const sv = (d) => crypto.createHash('sha256').update(d.senha).digest('hex').slice(0, 12);
const sha = (t) => crypto.createHash('sha256').update(t).digest('hex');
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
  if (!u || u.status !== 'aprovado' || p.sv !== sv(u)) return fail(res, 401, 'Sessão expirada. Faça login novamente.');
  req.user = u; next();
}
const coord = (req, res, next) => (req.user.perfil === 'Coordenação' ? next() : fail(res, 403, 'Apenas a coordenação pode fazer isso.'));

// ---------- Público ----------
router.get('/turmas', (req, res) => res.json(TURMAS));
router.get('/olimpiadas', async (req, res) => {
  const { q = '', area = '', status = '' } = req.query, t = q.toLowerCase();
  const todas = await db.listOlimpiadas();
  res.json({ total: todas.length, areas: [...new Set(todas.map((o) => o.eixo))],
    itens: ordenar(todas.filter((o) => (!t || o.sigla.toLowerCase().includes(t) || o.nome.toLowerCase().includes(t)) && (!area || o.eixo === area) && (!status || o.status === status))) });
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
  if (!b.confirmaCampus) e.confirmaCampus = 'Confirme que você é estudante do IFCE Campus Crato.';
  if (!b.consentimento) e.consentimento = 'É necessário autorizar o uso dos dados.';
  if (Object.keys(e).length) return fail(res, 422, 'Corrija os campos destacados.', e);
  const c = onlyDigits(b.cpf), cpf = `${c.slice(0, 3)}.${c.slice(3, 6)}.${c.slice(6, 9)}-${c.slice(9)}`;
  if (await db.cpfJaInscrito(o.id, cpf)) return fail(res, 409, 'Já existe uma pré-inscrição com este CPF nesta olimpíada.', { cpf: 'CPF já inscrito.' });
  const n = await db.createInscricao({ olimpiadaId: o.id, nome: b.nome.trim(), nascimento: b.nascimento, cpf, email: b.email.trim(), telefone: b.telefone.trim(), turma: `${b.turma} — Turma ${letra}`, equipe: (b.equipe || '').trim() });
  res.status(201).json({ olimpiada: `${o.sigla} — ${o.nome}`, estudante: n.nome, turma: n.turma, status: 'Aguardando efetivação docente' });
});

// ---------- Mural de Honra (público) ----------
router.get('/mural', async (req, res) => {
  const itens = (await db.listMural({ soVisiveis: true })).map(({ id, titulo, olimpiada, ano, medalha, curso, turma, frase, fotoUrl }) => ({ id, titulo, olimpiada, ano, medalha, curso, turma, frase, fotoUrl }));
  res.json({ itens, anos: [...new Set(itens.map((m) => m.ano))].sort((a, b) => b - a), olimpiadas: [...new Set(itens.map((m) => m.olimpiada))].sort() });
});

// ---------- Docente: acesso ----------
router.post('/docente/login', async (req, res) => {
  const { email = '', senha = '' } = req.body;
  const k = chave(req);
  if (bloqueado(k)) return fail(res, 429, 'Muitas tentativas. Aguarde 15 minutos e tente de novo.');
  const d = await db.getDocenteByEmail(email.trim());
  if (!d || !bcrypt.compareSync(senha, d.senha)) { registraFalha(k); return fail(res, 401, 'E-mail ou senha incorretos.'); }
  falhas.delete(k);
  if (d.status === 'revogado') return fail(res, 403, 'Seu acesso foi revogado. Procure a coordenação do portal.');
  if (d.status !== 'aprovado') return fail(res, 403, 'Seu cadastro ainda aguarda aprovação.', { pendente: true, email: d.email });
  res.json({ token: sign({ id: d.id, exp: Date.now() + 8 * 3600e3, sv: sv(d) }), docente: pub(d) });
});
// ---- Recuperação de senha por e-mail ----
const pedidos = new Map();
const excedeu = (k, max, janela) => { const agora = Date.now(), l = (pedidos.get(k) || []).filter((t) => agora - t < janela); l.push(agora); pedidos.set(k, l); return l.length > max; };
setInterval(() => { const agora = Date.now(); for (const [k, l] of pedidos) if (!l.some((t) => agora - t < 3600e3)) pedidos.delete(k); }, 15 * 60e3).unref();
const escHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
router.post('/docente/esqueci-senha', async (req, res) => {
  if (!mailer.pronto()) return fail(res, 503, 'A recuperação de senha por e-mail ainda não foi configurada no servidor. Procure a coordenação.');
  const resp = { ok: true, message: 'Se esse e-mail estiver cadastrado e ativo, enviamos um link para criar uma nova senha. Ele vale por 1 hora. Confira também a caixa de spam.' }; // resposta igual para qualquer e-mail
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!emailOk(email) || excedeu('e|' + email, 1, 120e3) || excedeu('ip|' + req.ip, 10, 3600e3)) return res.json(resp);
  res.json(resp); // responde na hora (igual para qualquer e-mail); o envio acontece em segundo plano
  try {
    const d = await db.getDocenteByEmail(email);
    if (d && d.status === 'aprovado') {
      const token = crypto.randomBytes(32).toString('hex'); // só o hash fica guardado; um novo pedido invalida o anterior
      await db.definirTokenReset(d.id, sha(token), Date.now() + 3600e3);
      const link = `${mailer.baseUrl(req)}/docente/redefinir?token=${token}`, nome = d.nome.split(' ')[0];
      await mailer.enviar({ to: d.email, subject: 'Redefinir sua senha — Portal de Olimpíadas IFCE Campus Crato',
        text: `Olá, ${nome}.\n\nRecebemos um pedido para redefinir a senha do seu acesso ao Portal de Olimpíadas do IFCE Campus Crato. Para criar uma nova senha, abra o link abaixo (vale por 1 hora):\n\n${link}\n\nSe você não fez esse pedido, ignore esta mensagem: sua senha continua a mesma.`,
        html: `<p>Olá, ${escHtml(nome)}.</p><p>Recebemos um pedido para redefinir a senha do seu acesso ao <b>Portal de Olimpíadas do IFCE Campus Crato</b>. Clique no botão para criar uma nova senha (vale por 1 hora):</p><p><a href="${link}" style="background:#2e9e44;color:#fff;padding:10px 18px;border-radius:7px;text-decoration:none;font-weight:600">Criar nova senha</a></p><p style="color:#555;font-size:13px">Se você não fez esse pedido, ignore esta mensagem: sua senha continua a mesma.</p>` });
    }
  } catch (er) {
    const bloqueio = ['ETIMEDOUT', 'ECONNECTION', 'ESOCKET'].includes(er.code) ? ' — se o serviço está no plano gratuito do Render, as portas SMTP 465 e 587 são bloqueadas (é preciso um plano pago ou um serviço de e-mail por API).' : '';
    console.error('Falha ao enviar e-mail de recuperação (' + (mailer.provedor() || 'nenhum serviço') + '):', er.message + (mailer.provedor() === 'smtp' ? bloqueio : ''));
  }
});
router.post('/docente/redefinir-senha', async (req, res) => {
  const { token = '', nova = '', confirmar = '' } = req.body, e = {};
  if (String(nova).length < 8) e.nova = 'A senha deve ter ao menos 8 caracteres.';
  if (nova !== confirmar) e.confirmar = 'As senhas não conferem.';
  if (Object.keys(e).length) return fail(res, 422, 'Corrija os campos destacados.', e);
  const d = /^[a-f0-9]{64}$/.test(String(token)) && (await db.getDocentePorTokenReset(sha(String(token))));
  if (!d || d.status !== 'aprovado') return fail(res, 400, 'Link inválido ou expirado. Peça um novo link.');
  await db.setSenhaDocente(d.id, bcrypt.hashSync(nova, 10)); // apaga o link e derruba os logins antigos
  for (const k of [...falhas.keys()]) if (k.endsWith('|' + d.email.toLowerCase())) falhas.delete(k); // libera um bloqueio de tentativas, se houver
  res.json({ ok: true });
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
  const d = await db.createDocente({ nome: b.nome.trim(), email: b.email.trim().toLowerCase(), siape: onlyDigits(b.siape), campus: b.campus, perfil: b.perfil, senha: bcrypt.hashSync(b.senha, 10) });
  res.status(201).json(pub(d));
});
router.get('/docente/status', async (req, res) => {
  const d = await db.getDocenteByEmail((req.query.email || '').trim());
  d ? res.json({ email: d.email, status: d.status }) : fail(res, 404, 'Cadastro não encontrado.');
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

const limpaEtapas = (b) => {
  const lista = Array.isArray(b.etapas) ? b.etapas : (b.prova ? [{ nome: '1ª Fase', data: b.prova }] : []); // cliente antigo: só a 1ª fase
  return lista.slice(0, 8).map((e, i) => ({ nome: String(e.nome || '').trim().slice(0, 40) || ord(i), data: String(e.data || '').trim().slice(0, 40) }))
    .filter((e, i) => e.data || String(lista[i].nome || '').trim());
};
const campos = (b) => {
  const etapas = limpaEtapas(b);
  return { sigla: (b.sigla || '').trim(), nome: (b.nome || '').trim(), eixo: b.eixo, status: b.status, modalidade: b.modalidade, participacao: b.participacao,
    etapas, fases: textoFases(etapas), prazo: b.prazo || '', prova: (etapas[0] && etapas[0].data) || '', resultado: b.resultado || '—', publico: b.publico || '', exigeEquipe: !!b.exigeEquipe,
    docs: (b.docs || []).filter((d) => d.titulo && d.url) };
};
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
router.delete('/docente/olimpiadas/:id', auth, async (req, res) => {
  try { await db.removerImagem(req.params.id); } catch { /* a imagem é opcional */ }
  await db.deleteOlimpiada(req.params.id); res.json({ ok: true });
});

// ---------- Imagem da olimpíada (PNG, JPG ou WebP, até 2 MB) ----------
function tipoImagem(b) {
  if (b.length > 12 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length > 12 && b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP') return 'image/webp';
  return null; // confere o conteúdo do arquivo, e não só o que o navegador declara
}
router.put('/docente/olimpiadas/:id/imagem', auth, express.raw({ type: () => true, limit: '2mb' }), async (req, res) => {
  if (!(await db.getOlimpiada(req.params.id))) return fail(res, 404, 'Olimpíada não encontrada.');
  const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
  if (!buf.length) return fail(res, 422, 'Nenhuma imagem recebida.');
  const tipo = tipoImagem(buf);
  if (!tipo) return fail(res, 415, 'Formato inválido. Use PNG, JPG ou WebP.');
  res.json({ imagemUrl: await db.salvarImagem(req.params.id, buf, tipo) });
});
router.delete('/docente/olimpiadas/:id/imagem', auth, async (req, res) => {
  if (!(await db.getOlimpiada(req.params.id))) return fail(res, 404, 'Olimpíada não encontrada.');
  await db.removerImagem(req.params.id); res.json({ ok: true });
});

// ---------- Mural de Honra (painel docente) ----------
const MEDALHAS = ['ouro', 'prata', 'bronze', 'mencao'];
function muralCampos(b) {
  const e = {}, t = (v, n) => String(v || '').trim().slice(0, n), ano = parseInt(b.ano, 10);
  const d = { titulo: t(b.titulo, 120), olimpiada: t(b.olimpiada, 40), ano, medalha: b.medalha, curso: t(b.curso, 80), turma: t(b.turma, 30), frase: t(b.frase, 280), visivel: b.visivel !== false };
  if (d.titulo.length < 3) e.titulo = 'Informe o nome do estudante (ou da equipe).';
  if (!d.olimpiada) e.olimpiada = 'Informe a olimpíada.';
  if (!(ano >= 2000 && ano <= new Date().getFullYear() + 1)) e.ano = 'Ano inválido.';
  if (!MEDALHAS.includes(d.medalha)) e.medalha = 'Escolha a premiação.';
  return { d, e };
}
router.get('/docente/mural', auth, async (req, res) => res.json({ itens: await db.listMural() }));
router.post('/docente/mural', auth, async (req, res) => {
  const { d, e } = muralCampos(req.body);
  if (Object.keys(e).length) return fail(res, 422, 'Corrija os campos destacados.', e);
  res.status(201).json(await db.createMural(d));
});
router.put('/docente/mural/:id', auth, async (req, res) => {
  const atual = await db.getMural(req.params.id);
  if (!atual) return fail(res, 404, 'Registro não encontrado.');
  const { d, e } = muralCampos({ ...atual, ...req.body });
  if (Object.keys(e).length) return fail(res, 422, 'Corrija os campos destacados.', e);
  res.json(await db.updateMural(atual.id, d));
});
router.post('/docente/mural/:id/mover', auth, async (req, res) => {
  if (!['cima', 'baixo'].includes(req.body.dir)) return fail(res, 422, 'Direção inválida.');
  if (!(await db.getMural(req.params.id))) return fail(res, 404, 'Registro não encontrado.');
  await db.moverMural(req.params.id, req.body.dir); res.json({ ok: true });
});
router.delete('/docente/mural/:id', auth, async (req, res) => {
  try { await db.removerFotoMural(req.params.id); } catch { /* a foto é parte do registro */ }
  await db.deleteMural(req.params.id); res.json({ ok: true });
});
router.put('/docente/mural/:id/foto', auth, express.raw({ type: () => true, limit: '2mb' }), async (req, res) => {
  if (!(await db.getMural(req.params.id))) return fail(res, 404, 'Registro não encontrado.');
  const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
  if (!buf.length) return fail(res, 422, 'Nenhuma imagem recebida.');
  const tipo = tipoImagem(buf);
  if (!tipo) return fail(res, 415, 'Formato inválido. Use PNG, JPG ou WebP.');
  res.json({ fotoUrl: await db.salvarFotoMural(req.params.id, buf, tipo) });
});

// ---------- Aprovações (coordenação) ----------
router.get('/docente/aprovacoes', auth, coord, async (req, res) => res.json((await db.listPendentes()).map(pub)));
router.post('/docente/aprovacoes/:id/:acao', auth, coord, async (req, res) => {
  const { id, acao } = req.params;
  if (acao === 'aprovar') await db.aprovarDocente(id);
  else if (acao === 'recusar') await db.removerDocente(id);
  else return fail(res, 400, 'Ação inválida.');
  res.json({ ok: true });
});

// ---------- Gerenciar docentes (coordenação) ----------
const PERFIS = ['Professor Orientador', 'Coordenação'];
async function alvo(req, res) {
  const d = await db.getDocente(req.params.id);
  if (!d) { fail(res, 404, 'Docente não encontrado.'); return null; }
  if (d.id === req.user.id) { fail(res, 409, 'Você não pode alterar a sua própria conta.'); return null; } // também garante que sempre sobra uma coordenação ativa
  return d;
}
router.get('/docente/docentes', auth, coord, async (req, res) => res.json((await db.listDocentes()).map(pub)));
router.post('/docente/docentes/:id/revogar', auth, coord, async (req, res) => { const d = await alvo(req, res); if (!d) return; await db.setStatusDocente(d.id, 'revogado'); res.json({ ok: true }); });
router.post('/docente/docentes/:id/reativar', auth, coord, async (req, res) => { const d = await alvo(req, res); if (!d) return; await db.setStatusDocente(d.id, 'aprovado'); res.json({ ok: true }); });
router.put('/docente/docentes/:id/perfil', auth, coord, async (req, res) => {
  if (!PERFIS.includes(req.body.perfil)) return fail(res, 422, 'Perfil inválido.');
  const d = await alvo(req, res); if (!d) return; await db.setPerfilDocente(d.id, req.body.perfil); res.json({ ok: true });
});
router.delete('/docente/docentes/:id', auth, coord, async (req, res) => { const d = await alvo(req, res); if (!d) return; await db.removerDocente(d.id); res.json({ ok: true }); });

router.use((req, res) => fail(res, 404, 'Rota não encontrada.'));
module.exports = router;
