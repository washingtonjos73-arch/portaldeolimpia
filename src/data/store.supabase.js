// Camada de dados (Supabase). Converte snake_case do banco <-> camelCase usado pela API/front.
const supabase = require('../../supabase');
const { derivar, textoFases } = require('./etapas');

const run = async (q) => { const { data, error } = await q; if (error) throw new Error(error.message); return data; };

const olimFromRow = (r) => r && ({ id: r.id, sigla: r.sigla, nome: r.nome, eixo: r.eixo, status: r.status, modalidade: r.modalidade,
  participacao: r.participacao, ...(() => { const etapas = derivar({ etapas: r.etapas, fases: r.fases, prova: r.prova }); return { etapas, fases: textoFases(etapas) }; })(), prazo: r.prazo || '', prova: r.prova || '', resultado: r.resultado || '—',
  publico: r.publico || '', exigeEquipe: !!r.exige_equipe, docs: r.docs || [], imagemUrl: r.imagem_url || '' });
const olimToRow = (o) => ({ sigla: o.sigla, nome: o.nome, eixo: o.eixo, status: o.status, modalidade: o.modalidade, participacao: o.participacao,
  fases: o.fases || null, etapas: o.etapas, prazo: o.prazo, prova: o.prova, resultado: o.resultado, publico: o.publico, exige_equipe: o.exigeEquipe, docs: o.docs });
const inscFromRow = (r) => ({ id: r.id, olimpiadaId: r.olimpiada_id, nome: r.nome, nascimento: r.nascimento, cpf: r.cpf, email: r.email,
  telefone: r.telefone, turma: r.turma, equipe: r.equipe || '', data: r.data_inscricao });
const docFromRow = (r) => r && ({ id: r.id, nome: r.nome, email: r.email, siape: r.siape, campus: r.campus, perfil: r.perfil, status: r.status,
  data: r.criado_em ? r.criado_em.slice(0, 10) : '', senha: r.senha_hash });

const BUCKET = 'olimpiadas';
const EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
const apagarArquivo = async (url) => { // melhor esforço: remove o arquivo antigo do Storage
  const path = url && url.split(`/${BUCKET}/`)[1];
  if (path) await supabase.storage.from(BUCKET).remove([decodeURIComponent(path)]);
};

const muralFromRow = (r) => r && ({ id: r.id, titulo: r.titulo, olimpiada: r.olimpiada, ano: r.ano, medalha: r.medalha, curso: r.curso || '', turma: r.turma || '',
  frase: r.frase || '', fotoUrl: r.foto_url || '', visivel: r.visivel !== false, ordem: r.ordem || 0 });
const muralToRow = (m) => ({ titulo: m.titulo, olimpiada: m.olimpiada, ano: m.ano, medalha: m.medalha, curso: m.curso || null, turma: m.turma || null, frase: m.frase || null, visivel: m.visivel !== false });
const muralLista = async () => (await run(supabase.from('mural').select('*').order('ordem', { ascending: true }).order('criado_em', { ascending: true }))).map(muralFromRow);

module.exports = {
  // ----- olimpíadas -----
  listOlimpiadas: async () => (await run(supabase.from('olimpiadas').select('*').order('criado_em', { ascending: true }))).map(olimFromRow),
  getOlimpiada: async (id) => olimFromRow(await run(supabase.from('olimpiadas').select('*').eq('id', id).maybeSingle())),
  createOlimpiada: async (o) => olimFromRow(await run(supabase.from('olimpiadas').insert({ id: o.id, ...olimToRow(o) }).select().single())),
  updateOlimpiada: async (id, o) => olimFromRow(await run(supabase.from('olimpiadas').update(olimToRow(o)).eq('id', id).select().single())),
  salvarImagem: async (id, buf, mime) => {
    const atual = await run(supabase.from('olimpiadas').select('imagem_url').eq('id', id).maybeSingle());
    const path = `${id}-${Date.now()}.${EXT[mime]}`;
    const up = await supabase.storage.from(BUCKET).upload(path, buf, { contentType: mime, upsert: true });
    if (up.error) throw new Error(up.error.message);
    const url = supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
    await run(supabase.from('olimpiadas').update({ imagem_url: url }).eq('id', id));
    await apagarArquivo(atual && atual.imagem_url).catch(() => {});
    return url;
  },
  removerImagem: async (id) => {
    const atual = await run(supabase.from('olimpiadas').select('imagem_url').eq('id', id).maybeSingle());
    await run(supabase.from('olimpiadas').update({ imagem_url: null }).eq('id', id));
    await apagarArquivo(atual && atual.imagem_url).catch(() => {});
  },
  deleteOlimpiada: (id) => run(supabase.from('olimpiadas').delete().eq('id', id)),

  // ----- mural de honra -----
  listMural: async ({ soVisiveis } = {}) => (await muralLista()).filter((m) => !soVisiveis || (m.visivel && m.fotoUrl)),
  getMural: async (id) => muralFromRow(await run(supabase.from('mural').select('*').eq('id', id).maybeSingle())),
  createMural: async (m) => {
    const l = await muralLista(), ordem = l.length ? Math.min(...l.map((x) => x.ordem)) - 1 : 0; // o mais novo aparece primeiro
    return muralFromRow(await run(supabase.from('mural').insert({ ...muralToRow(m), ordem }).select().single()));
  },
  updateMural: async (id, m) => muralFromRow(await run(supabase.from('mural').update(muralToRow(m)).eq('id', id).select().single())),
  moverMural: async (id, dir) => {
    const l = await muralLista(), i = l.findIndex((x) => x.id === id), j = dir === 'cima' ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= l.length) return;
    [l[i], l[j]] = [l[j], l[i]];
    await Promise.all(l.map((x, k) => (x.ordem === k ? null : run(supabase.from('mural').update({ ordem: k }).eq('id', x.id))))); // renumera 0..n sem repetir
  },
  deleteMural: (id) => run(supabase.from('mural').delete().eq('id', id)),
  salvarFotoMural: async (id, buf, mime) => {
    const atual = await run(supabase.from('mural').select('foto_url').eq('id', id).maybeSingle());
    const path = `mural-${id}-${Date.now()}.${EXT[mime]}`;
    const up = await supabase.storage.from(BUCKET).upload(path, buf, { contentType: mime, upsert: true });
    if (up.error) throw new Error(up.error.message);
    const url = supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
    await run(supabase.from('mural').update({ foto_url: url }).eq('id', id));
    await apagarArquivo(atual && atual.foto_url).catch(() => {});
    return url;
  },
  removerFotoMural: async (id) => {
    const atual = await run(supabase.from('mural').select('foto_url').eq('id', id).maybeSingle());
    await run(supabase.from('mural').update({ foto_url: null }).eq('id', id));
    await apagarArquivo(atual && atual.foto_url).catch(() => {});
  },

  // ----- inscrições -----
  listInscricoes: async ({ olimpiada, turma } = {}) => {
    let q = supabase.from('inscricoes').select('*').order('criado_em', { ascending: true });
    if (olimpiada) q = q.eq('olimpiada_id', olimpiada);
    if (turma) q = q.eq('turma', turma);
    return (await run(q)).map(inscFromRow);
  },
  createInscricao: async (i) => inscFromRow(await run(supabase.from('inscricoes').insert({ olimpiada_id: i.olimpiadaId, nome: i.nome,
    nascimento: i.nascimento, cpf: i.cpf, email: i.email, telefone: i.telefone, turma: i.turma, equipe: i.equipe || null }).select().single())),
  cpfJaInscrito: async (olimpiadaId, cpf) => !!(await run(supabase.from('inscricoes').select('id').eq('olimpiada_id', olimpiadaId).eq('cpf', cpf).limit(1))).length,
  deleteInscricao: (id) => run(supabase.from('inscricoes').delete().eq('id', id)),
  contagens: async () => {
    const c = {}; (await run(supabase.from('inscricoes').select('olimpiada_id'))).forEach((r) => { c[r.olimpiada_id] = (c[r.olimpiada_id] || 0) + 1; }); return c;
  },

  // ----- docentes -----
  getDocenteByEmail: async (email) => docFromRow(await run(supabase.from('docentes').select('*').ilike('email', email).maybeSingle())),
  getDocente: async (id) => docFromRow(await run(supabase.from('docentes').select('*').eq('id', id).maybeSingle())),
  createDocente: async (d) => docFromRow(await run(supabase.from('docentes').insert({ nome: d.nome, email: d.email, siape: d.siape, campus: d.campus,
    perfil: d.perfil, senha_hash: d.senha, status: d.status || 'pendente' }).select().single())),
  listPendentes: async () => (await run(supabase.from('docentes').select('*').eq('status', 'pendente').order('criado_em'))).map(docFromRow),
  listDocentes: async () => (await run(supabase.from('docentes').select('*').neq('status', 'pendente').order('nome'))).map(docFromRow),
  setStatusDocente: (id, status) => run(supabase.from('docentes').update({ status }).eq('id', id)),
  definirTokenReset: (id, hash, expira) => run(supabase.from('docentes').update({ token_reset: hash, token_reset_expira: new Date(expira).toISOString() }).eq('id', id)),
  getDocentePorTokenReset: async (hash) => docFromRow(await run(supabase.from('docentes').select('*').eq('token_reset', hash).gt('token_reset_expira', new Date().toISOString()).maybeSingle())),
  setSenhaDocente: (id, hash) => run(supabase.from('docentes').update({ senha_hash: hash, token_reset: null, token_reset_expira: null }).eq('id', id)),
  setPerfilDocente: (id, perfil) => run(supabase.from('docentes').update({ perfil }).eq('id', id)),
  aprovarDocente: (id) => run(supabase.from('docentes').update({ status: 'aprovado' }).eq('id', id)),
  removerDocente: (id) => run(supabase.from('docentes').delete().eq('id', id)),
};
