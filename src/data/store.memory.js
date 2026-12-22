// Armazenamento em memória, com a mesma interface de store.supabase.js.
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const uid = () => crypto.randomUUID();
const hoje = () => new Date().toISOString().slice(0, 10);
const { derivar, textoFases } = require('./etapas');
const O = (id, sigla, nome, eixo, status, modalidade, participacao, prazo, prova, resultado, publico, exigeEquipe, fases, docs = []) =>
  ({ id, sigla, nome, eixo, status, modalidade, participacao, fases, prazo, prova, resultado, publico, exigeEquipe, docs });

const olimpiadas = [
  O('omif', 'OMIF', 'Olimpíada de Matemática das IFs', 'Matemática e Lógica', 'aberta', 'Presencial', 'Individual', '2026-05-20', '2026-06-15', '2026-07-10', 'Ensino Médio / Técnico Integrado', false, '2 Fases', [{ titulo: 'Edital Oficial 2026', url: '#' }]),
  O('obg', 'OBG', 'Olimpíada Brasileira de Geografia', 'Humanas e Linguagens', 'aberta', 'Online', 'Equipes de 3', '2026-05-28', '10 a 14/06/2026', '2026-07-02', 'Ensino Médio / Técnico Integrado', true, undefined, [{ titulo: 'Edital Oficial 2026', url: '#' }, { titulo: 'Prova 2025 + Gabarito', url: '#' }, { titulo: 'Prova 2024 + Gabarito', url: '#' }]),
  O('obmep', 'OBMEP', 'Olimpíada Brasileira de Matemática', 'Matemática e Lógica', 'aberta', 'Presencial', 'Individual', '2026-05-30', '2026-06-03', '2026-07-18', 'Ensino Fundamental II / Médio', false, '2 Fases'),
  O('mobfog', 'MOBFOG', 'Mostra Brasileira de Foguetes', 'Ciências e Astronomia', 'breve', 'Presencial', 'Equipes', 'Previsto: Junho', '20 a 24/08/2026', '2026-09-15', 'Ensino Fundamental / Médio', true),
  O('oche', 'OCHE', 'Olimpíada de Ciências Humanas do Ceará', 'Humanas e Linguagens', 'breve', 'Online', 'Individual', 'Previsto: Julho', '2026-09-12', '2026-10-08', 'Ensino Médio', false),
  O('obap', 'OBAP', 'Olimpíada Brasileira de Agropecuária', 'Técnica e Gestão', 'breve', 'Híbrida', 'Equipes de 3', 'Previsto: Julho', '—', '—', 'Técnico Integrado', true),
  O('canguru', 'Canguru', 'Canguru de Matemática Brasil', 'Matemática e Lógica', 'encerrada', 'Presencial ou Online', 'Individual', '2026-03-10', '2026-03-20', '2026-04-25', 'Ensino Fundamental / Médio', false),
];
olimpiadas.forEach((o) => { o.etapas = derivar(o); o.fases = textoFases(o.etapas); });
const inscricoes = [];
const D = (nome, email, siape, campus, perfil, senha, status, data) => ({ id: uid(), nome, email, siape, campus, perfil, senha: bcrypt.hashSync(senha, 10), status, data });
const docentes = [
  D('Coordenação de Competições', 'coordenacao@ifce.edu.br', '1000001', 'Campus Crato', 'Coordenação', 'admin1234', 'aprovado', hoje()),
  D('Sidney de Lima Pinto', 'sidney.pinto@ifce.edu.br', '1948203', 'Campus Crato', 'Professor Orientador', 'senha-temporaria', 'pendente', hoje()),
  D('Camila Vasconcelos Moura', 'camila.moura@ifce.edu.br', '2104857', 'Campus Juazeiro do Norte', 'Coordenação', 'senha-temporaria', 'pendente', hoje()),
];
const mural = []; // Mural de Honra (começa vazio; os docentes cadastram)
const clone = (x) => (x ? JSON.parse(JSON.stringify(x)) : x);
const rm = (arr, id) => { const i = arr.findIndex((x) => x.id === id); if (i >= 0) arr.splice(i, 1); };

module.exports = {
  listOlimpiadas: async () => clone(olimpiadas),
  getOlimpiada: async (id) => clone(olimpiadas.find((o) => o.id === id)),
  createOlimpiada: async (o) => { olimpiadas.push(clone(o)); return clone(o); },
  updateOlimpiada: async (id, o) => { const i = olimpiadas.findIndex((x) => x.id === id); olimpiadas[i] = { ...clone(o), id, imagemUrl: olimpiadas[i].imagemUrl }; return clone(olimpiadas[i]); },
  salvarImagem: async (id, buf, mime) => { const o = olimpiadas.find((x) => x.id === id); o.imagemUrl = `data:${mime};base64,${buf.toString('base64')}`; return o.imagemUrl; },
  removerImagem: async (id) => { const o = olimpiadas.find((x) => x.id === id); if (o) o.imagemUrl = ''; },
  deleteOlimpiada: async (id) => { rm(olimpiadas, id); for (let i = inscricoes.length - 1; i >= 0; i--) if (inscricoes[i].olimpiadaId === id) inscricoes.splice(i, 1); },

  // ----- mural de honra -----
  listMural: async ({ soVisiveis } = {}) => clone(mural.filter((m) => !soVisiveis || (m.visivel && m.fotoUrl)).sort((a, b) => a.ordem - b.ordem || a.criado - b.criado)),
  getMural: async (id) => clone(mural.find((m) => m.id === id)),
  createMural: async (m) => { const n = { ...m, id: uid(), fotoUrl: '', visivel: m.visivel !== false, ordem: mural.length ? Math.min(...mural.map((x) => x.ordem)) - 1 : 0, criado: Date.now() }; mural.push(n); return clone(n); },
  updateMural: async (id, m) => { const x = mural.find((i) => i.id === id); Object.assign(x, m); return clone(x); },
  moverMural: async (id, dir) => {
    const l = mural.sort((a, b) => a.ordem - b.ordem || a.criado - b.criado), i = l.findIndex((x) => x.id === id), j = dir === 'cima' ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= l.length) return;
    [l[i], l[j]] = [l[j], l[i]]; l.forEach((x, k) => { x.ordem = k; });
  },
  deleteMural: async (id) => rm(mural, id),
  salvarFotoMural: async (id, buf, mime) => { const m = mural.find((x) => x.id === id); m.fotoUrl = `data:${mime};base64,${buf.toString('base64')}`; return m.fotoUrl; },
  removerFotoMural: async (id) => { const m = mural.find((x) => x.id === id); if (m) m.fotoUrl = ''; },

  listInscricoes: async ({ olimpiada, turma } = {}) => clone(inscricoes.filter((i) => (!olimpiada || i.olimpiadaId === olimpiada) && (!turma || i.turma === turma))),
  createInscricao: async (i) => { const n = { ...i, id: uid(), equipe: i.equipe || '', data: hoje() }; inscricoes.push(n); return clone(n); },
  cpfJaInscrito: async (olimpiadaId, cpf) => inscricoes.some((i) => i.olimpiadaId === olimpiadaId && i.cpf === cpf),
  deleteInscricao: async (id) => rm(inscricoes, id),
  contagens: async () => { const c = {}; inscricoes.forEach((i) => { c[i.olimpiadaId] = (c[i.olimpiadaId] || 0) + 1; }); return c; },

  getDocenteByEmail: async (email) => clone(docentes.find((d) => d.email.toLowerCase() === email.toLowerCase())),
  getDocente: async (id) => clone(docentes.find((d) => d.id === id)),
  createDocente: async (d) => { const n = { ...d, id: uid(), status: d.status || 'pendente', data: hoje() }; docentes.push(n); return clone(n); },
  listPendentes: async () => clone(docentes.filter((d) => d.status === 'pendente')),
  listDocentes: async () => clone(docentes.filter((d) => d.status !== 'pendente').sort((a, b) => a.nome.localeCompare(b.nome))),
  setStatusDocente: async (id, status) => { const d = docentes.find((x) => x.id === id); if (d) d.status = status; },
  definirTokenReset: async (id, hash, expira) => { const d = docentes.find((x) => x.id === id); if (d) { d.tokenReset = hash; d.tokenResetExpira = expira; } },
  getDocentePorTokenReset: async (hash) => clone(docentes.find((x) => x.tokenReset && x.tokenReset === hash && x.tokenResetExpira > Date.now())),
  setSenhaDocente: async (id, hash) => { const d = docentes.find((x) => x.id === id); if (d) { d.senha = hash; d.tokenReset = null; d.tokenResetExpira = null; } },
  setPerfilDocente: async (id, perfil) => { const d = docentes.find((x) => x.id === id); if (d) d.perfil = perfil; },
  aprovarDocente: async (id) => { const d = docentes.find((x) => x.id === id); if (d) d.status = 'aprovado'; },
  removerDocente: async (id) => rm(docentes, id),
};
