if (!sessionStorage.getItem('token')) location.href = '/docente/login';
const me = JSON.parse(sessionStorage.getItem('docente') || '{}'); let olims = [], editId = null, contagens = {}, imgFile = null, imgRemove = false;
const rows = (el, html, cols) => (el.innerHTML = html || `<tr><td class="empty" colspan="${cols}">Nada por aqui ainda.</td></tr>`);
function tab(t) { $$('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === t)); ['ins', 'ger', 'mur', 'apr', 'doc'].forEach((s) => ($('#' + s).hidden = s !== t)); $('#exp').hidden = t !== 'ins'; $('#nova').hidden = t === 'mur'; $('#novaf').hidden = t !== 'mur'; if (t === 'apr') loadApr(); if (t === 'doc') loadDoc(); if (t === 'mur') loadMur(); }
$$('.tabs button').forEach((b) => (b.onclick = () => tab(b.dataset.t)));
if (me.perfil === 'Coordenação') { $('#tapr').hidden = false; $('#tdoc').hidden = false; }

async function loadOlims() {
  if (!TURMAS.length) await loadTurmas();
  const d = await api('/api/olimpiadas'); olims = d.itens; contagens = await api('/api/docente/contagens');
  $('[data-t=ger]').textContent = `Gerenciar Olimpíadas (${d.total})`;
  const cur = $('#fo').value; $('#fo').innerHTML = '<option value="">Olimpíada: Todas</option>' + olims.map((o) => `<option value="${o.id}">${esc(o.sigla)} — ${esc(o.nome)}</option>`).join(''); $('#fo').value = cur || 'obg';
  $('#ft').innerHTML = '<option value="">Turma: Todas</option>' + TURMAS.map((t) => `<option>${t}</option>`).join('');
  renderGer(); loadIns();
}
async function loadIns() {
  const d = await api('/api/docente/inscritos?' + new URLSearchParams({ olimpiada: $('#fo').value, turma: $('#ft').value, q: $('#fq').value }));
  const o = olims.find((x) => x.id === $('#fo').value);
  $('#cnt').innerHTML = `Exibindo ${d.itens.length} inscritos${o ? ' em <b>' + esc(o.sigla) + ' — ' + esc(o.nome) + '</b>' : ''}`;
  rows($('#r1'), d.itens.map((i) => `<tr><td class="first" data-l="Nome"><b>${esc(i.nome)}</b></td><td data-l="CPF" class="num">${esc(i.cpf)}</td><td data-l="Turma">${esc(i.turma)}</td>
    <td data-l="Contato">${esc(i.email)}<br><span class="mut">${esc(i.telefone)}</span></td><td data-l="Equipe">${esc(i.equipe || '—')}</td><td data-l="Inscrição" class="mut">${fmt(i.data)}</td>
    <td data-l=""><button class="ico" title="Excluir" aria-label="Excluir inscrição de ${esc(i.nome)}" data-del="${i.id}">🗑</button></td></tr>`).join(''), 7);
}
function renderGer() {
  const t = $('#gq').value.toLowerCase(), s = $('#gs').value;
  rows($('#r2'), olims.filter((o) => (!t || (o.sigla + o.nome).toLowerCase().includes(t)) && (!s || o.status === s)).map((o) => `<tr><td class="first" data-l="Olimpíada"><b>${esc(o.sigla)}</b> — ${esc(o.nome)}</td>
    <td data-l="Eixo"><span class="mut">${esc(o.eixo)}</span><br>${modTag(o)}</td><td data-l="Prazo interno"><b>${fmt(o.prazo)}</b></td><td data-l="Inscritos">${contagens[o.id] || 0} alunos</td>
    <td data-l="Status"><select class="badge ${ST[o.status][1]}" data-st="${o.id}" aria-label="Status de ${esc(o.sigla)}" style="border:0">${Object.entries(ST).map(([k, v]) => `<option value="${k}" ${k === o.status ? 'selected' : ''}>${v[0]}</option>`).join('')}</select></td>
    <td data-l=""><button class="btn sm" data-ed="${o.id}">✏ Editar</button> <button class="ico" data-rm="${o.id}" aria-label="Excluir ${esc(o.sigla)}">🗑</button></td></tr>`).join(''), 6);
}
async function loadDoc() {
  const d = await api('/api/docente/docentes');
  rows($('#r4'), d.map((x) => { const eu = x.id === me.id; return `<tr><td class="first" data-l="Docente"><b>${esc(x.nome)}</b><br><span class="mut" style="font-weight:400;font-size:11px">${esc(x.email)}</span></td><td data-l="SIAPE">${esc(x.siape)}</td><td data-l="Campus">${esc(x.campus)}</td>
    <td data-l="Perfil">${eu ? esc(x.perfil) + ' <span class="mut">(você)</span>' : `<select data-pf="${x.id}" aria-label="Perfil de ${esc(x.nome)}"><option ${x.perfil === 'Professor Orientador' ? 'selected' : ''}>Professor Orientador</option><option ${x.perfil === 'Coordenação' ? 'selected' : ''}>Coordenação</option></select>`}</td>
    <td data-l="Situação"><span class="badge ${x.status === 'aprovado' ? 'b-green' : 'b-gray'}">${x.status === 'aprovado' ? 'Ativo' : 'Revogado'}</span></td>
    <td data-l="">${eu ? '' : (x.status === 'aprovado' ? `<button class="btn sm danger" data-rv="${x.id}">Revogar acesso</button>` : `<button class="btn pri sm" data-ra="${x.id}">Reativar</button>`) + ` <button class="ico" data-xd="${x.id}" aria-label="Excluir conta de ${esc(x.nome)}" title="Excluir conta">🗑</button>`}</td></tr>`; }).join(''), 6);
}
async function loadApr() {
  const d = await api('/api/docente/aprovacoes'); $('#tapr').innerHTML = `Aprovações${d.length ? `<span class="n">${d.length}</span>` : ''}`;
  rows($('#r3'), d.map((x) => `<tr><td class="first" data-l="Docente"><b>Prof. ${esc(x.nome)}</b><br><span class="mut" style="font-weight:400;font-size:11px">${esc(x.email)}</span></td><td data-l="SIAPE">${esc(x.siape)}</td><td data-l="Campus">${esc(x.campus)}</td><td data-l="Perfil">${esc(x.perfil)}</td><td data-l="Pedido" class="mut">${fmt(x.data)}</td>
    <td data-l=""><button class="btn pri sm" data-ap="${x.id}">Aprovar</button> <button class="btn sm danger" data-rc="${x.id}">Recusar</button></td></tr>`).join(''), 6);
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  try {
    if (d.del && confirm('Excluir esta pré-inscrição?')) { await api('/api/docente/inscritos/' + d.del, { method: 'DELETE' }); toast('Inscrição excluída'); await loadOlims(); }
    if (d.rm && confirm('Excluir esta olimpíada?')) { await api('/api/docente/olimpiadas/' + d.rm, { method: 'DELETE' }); toast('Olimpíada excluída'); await loadOlims(); }
    if (d.ed) openModal(olims.find((o) => o.id === d.ed));
    if (d.rv && confirm('Revogar o acesso desta pessoa? Ela perde o acesso ao painel imediatamente.')) { await api(`/api/docente/docentes/${d.rv}/revogar`, { method: 'POST' }); toast('Acesso revogado'); loadDoc(); }
    if (d.ra) { await api(`/api/docente/docentes/${d.ra}/reativar`, { method: 'POST' }); toast('Acesso reativado'); loadDoc(); }
    if (d.xd && confirm('Excluir esta conta definitivamente? Isso não pode ser desfeito.')) { await api('/api/docente/docentes/' + d.xd, { method: 'DELETE' }); toast('Conta excluída'); loadDoc(); }
    if (d.ap || d.rc) { await api(`/api/docente/aprovacoes/${d.ap || d.rc}/${d.ap ? 'aprovar' : 'recusar'}`, { method: 'POST' }); toast(d.ap ? 'Docente aprovado' : 'Solicitação recusada'); loadApr(); }
  } catch (er) { toast(er.message); }
});
document.addEventListener('change', async (e) => {
  if (e.target.dataset.pf) { try { await api(`/api/docente/docentes/${e.target.dataset.pf}/perfil`, { method: 'PUT', body: { perfil: e.target.value } }); toast('Perfil atualizado'); } catch (er) { toast(er.message); loadDoc(); } }
});
document.addEventListener('change', async (e) => { if (e.target.dataset.st) { try { await api('/api/docente/olimpiadas/' + e.target.dataset.st, { method: 'PUT', body: { status: e.target.value } }); toast('Status atualizado'); loadOlims(); } catch (er) { toast(er.message); } } });
$('#fo').onchange = $('#ft').onchange = loadIns; let tm; $('#fq').oninput = () => { clearTimeout(tm); tm = setTimeout(loadIns, 200); }; $('#gq').oninput = $('#gs').onchange = renderGer;
$('#exp').onclick = async () => {
  const r = await fetch('/api/docente/exportar?olimpiada=' + $('#fo').value, { headers: { Authorization: 'Bearer ' + sessionStorage.getItem('token') } });
  if (!r.ok) return toast('Não foi possível gerar a planilha.');
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(await r.blob()), download: `inscritos-${$('#fo').value || 'todas'}.xlsx` }); a.click(); URL.revokeObjectURL(a.href);
};
// ---- Modal de olimpíada ----
const mb = $('#mb'), mf = $('#mf');
const setThumb = (url) => { $('#thumb').innerHTML = url ? `<img src="${esc(url)}" alt="Imagem da olimpíada">` : '<span class="mut" style="font-size:11px">Sem imagem</span>'; $('#imgrm').hidden = !url; };
$('#imgbtn').onclick = () => $('#img').click();
$('#img').onchange = (e) => {
  const f = e.target.files[0]; if (!f) return; const err = $('#imgerr'); err.textContent = '';
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(f.type)) { err.textContent = 'Formato inválido. Use PNG, JPG ou WebP.'; e.target.value = ''; return; }
  if (f.size > 2 * 1024 * 1024) { err.textContent = 'A imagem tem mais de 2 MB.'; e.target.value = ''; return; }
  imgFile = f; imgRemove = false; setThumb(URL.createObjectURL(f));
};
$('#imgrm').onclick = () => { imgFile = null; imgRemove = true; $('#img').value = ''; setThumb(''); };
const iso = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || '');
const renumera = () => $$('#fases .frow').forEach((r, i) => { const n = $('input', r); if (/^\d+ª Fase$/.test(n.value.trim()) || !n.value.trim()) n.value = `${i + 1}ª Fase`; });
function faseRow(e = {}) {
  const r = document.createElement('div'); r.className = 'row frow';
  const n = $$('#fases .frow').length + 1, data = e.data || '', livre = data && !iso(data); // datas em texto livre (ex.: "10 a 14/06/2026") são preservadas
  r.innerHTML = `<input class="fn" placeholder="Nome da fase" value="${esc(e.nome || n + 'ª Fase')}" aria-label="Nome da fase ${n}"><input class="fd" type="${livre ? 'text' : 'date'}" value="${esc(data)}" aria-label="Data da fase ${n}" ${livre ? 'placeholder="Data"' : ''}><button type="button" class="ico" aria-label="Remover fase ${n}" title="Remover fase">✕</button>`;
  $('button', r).onclick = () => { r.remove(); renumera(); };
  $('#fases').append(r);
}
$('#addfase').onclick = () => { if ($$('#fases .frow').length < 8) faseRow(); };
const docRow = (d = {}) => { const r = document.createElement('div'); r.className = 'row'; r.style.cssText = 'margin-bottom:8px;flex-wrap:nowrap'; r.innerHTML = `<input placeholder="Título (ex.: Edital Oficial 2026)" value="${esc(d.titulo)}"><input placeholder="https://..." value="${esc(d.url)}">`; $('#docs').append(r); };
function openModal(o) {
  editId = o?.id || null; mf.reset(); $('#docs').innerHTML = ''; $('#mm').hidden = true;
  imgFile = null; imgRemove = false; $('#img').value = ''; $('#imgerr').textContent = ''; setThumb(o?.imagemUrl || ''); $('#mt').textContent = o ? 'Editar Olimpíada' : 'Cadastrar Nova Olimpíada';
  if (o) { ['sigla', 'nome', 'eixo', 'status', 'modalidade', 'participacao', 'publico'].forEach((k) => (mf.elements[k].value = o[k])); mf.elements.prazo.value = /^\d{4}-/.test(o.prazo) ? o.prazo : ''; mf.elements.resultado.value = iso(o.resultado) ? o.resultado : ''; mf.elements.exigeEquipe.checked = o.exigeEquipe; }
  $('#fases').innerHTML = ''; (o ? (o.etapas || []) : [{}]).forEach(faseRow);
  (o?.docs?.length ? o.docs : [{}]).forEach(docRow); mb.classList.add('open'); mf.elements.sigla.focus();
}
const closeModal = () => mb.classList.remove('open');
$('#nova').onclick = () => openModal(); $('#cx').onclick = $('#mx').onclick = closeModal; $('#add').onclick = () => docRow(); mb.addEventListener('click', (e) => { if (e.target === mb) closeModal(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });
mf.onsubmit = async (e) => {
  e.preventDefault(); const b = Object.fromEntries(new FormData(mf)); b.exigeEquipe = mf.elements.exigeEquipe.checked;
  if (!b.prazo && editId) delete b.prazo; if (!b.resultado && editId) delete b.resultado;
  b.etapas = $$('#fases .frow').map((r) => ({ nome: $('.fn', r).value.trim(), data: $('.fd', r).value.trim() }));
  b.docs = $$('#docs .row').map((r) => { const [t, u] = $$('input', r); return { titulo: t.value.trim(), url: u.value.trim() }; });
  try {
    const r = await api(editId ? '/api/docente/olimpiadas/' + editId : '/api/docente/olimpiadas', { method: editId ? 'PUT' : 'POST', body: b });
    editId = r.id; // se a imagem falhar, um novo "Salvar" edita esta mesma olimpíada
    if (imgFile) {
      const up = await fetch(`/api/docente/olimpiadas/${r.id}/imagem`, { method: 'PUT', headers: { 'Content-Type': imgFile.type, Authorization: 'Bearer ' + sessionStorage.getItem('token') }, body: imgFile });
      if (!up.ok) { loadOlims(); throw new Error('A olimpíada foi salva, mas a imagem não: ' + ((await up.json().catch(() => ({}))).message || 'falha no envio.')); }
    } else if (imgRemove) await api(`/api/docente/olimpiadas/${r.id}/imagem`, { method: 'DELETE' });
    closeModal(); toast('Olimpíada salva'); loadOlims();
  } catch (er) { $('#mm').textContent = er.message; $('#mm').hidden = false; }
};
if (me.perfil === 'Coordenação') loadApr().catch(() => {}); // mostra o contador de pendentes
tab('ins'); loadOlims().catch((er) => toast(er.message));
