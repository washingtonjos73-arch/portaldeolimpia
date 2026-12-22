// Painel docente: aba "Mural de Honra" (cadastrar, editar, ocultar, reordenar e excluir fotos)
let mural = [], muralEdit = null, muralFoto = null;
const MEDN = { ouro: 'Medalha de Ouro', prata: 'Medalha de Prata', bronze: 'Medalha de Bronze', mencao: 'Menção Honrosa' };
const MEDC = { ouro: '#f7e29a', prata: '#dfe5ea', bronze: '#f2c9a0', mencao: '#c9ecd9' };
const mrf = $('#mrf'), mmb = $('#mmb');

async function loadMur() {
  try { mural = (await api('/api/docente/mural')).itens; } catch (er) { return toast(er.message); }
  const cur = $('#mfo').value, sig = [...new Set(mural.map((m) => m.olimpiada))].sort();
  $('#mfo').innerHTML = '<option value="">Todas as Olimpíadas</option>' + sig.map((s) => `<option>${esc(s)}</option>`).join(''); $('#mfo').value = sig.includes(cur) ? cur : '';
  $('[data-t=mur]').textContent = `Mural de Honra (${mural.length})`; renderMur();
}
function renderMur() {
  const f = $('#mfo').value, ver = mural.filter((m) => !f || m.olimpiada === f);
  $('#mcnt').textContent = `${ver.length} ${ver.length === 1 ? 'foto' : 'fotos'}`;
  $('#mlist').innerHTML = ver.map((m) => { const p = mural.indexOf(m);
    return `<article class="mc ${m.visivel ? '' : 'off'}"><div class="mimg">${m.fotoUrl ? `<img src="${esc(m.fotoUrl)}" alt="Foto de ${esc(m.titulo)}" loading="lazy">` : '<div class="no">Sem foto</div>'}<span class="pos">#${p + 1}</span><span class="vis">${m.visivel ? 'Visível' : 'Oculta'}</span></div>
    <div class="mb"><span class="mchip" style="--m1:${MEDC[m.medalha]}">${esc(MEDN[m.medalha])}</span><h3>${esc(m.titulo)}</h3><p>${esc(m.olimpiada)} • ${m.ano}</p>${m.curso ? `<p>${esc(m.curso)}</p>` : ''}</div>
    <div class="mact"><button class="ico" data-mv="cima:${m.id}" aria-label="Mover para cima" ${p === 0 ? 'disabled' : ''}>↑</button><button class="ico" data-mv="baixo:${m.id}" aria-label="Mover para baixo" ${p === mural.length - 1 ? 'disabled' : ''}>↓</button><span class="sp"></span>
    <button class="btn sm" data-me="${m.id}">Editar</button><button class="ico" data-mo="${m.id}" aria-label="${m.visivel ? 'Ocultar' : 'Mostrar'} no mural" title="${m.visivel ? 'Ocultar do mural' : 'Mostrar no mural'}">${m.visivel ? '👁' : '🚫'}</button><button class="ico red" data-mx="${m.id}" aria-label="Excluir" title="Excluir">🗑</button></div></article>`; }).join('')
    || '<p class="empty">Nenhuma foto ainda. Clique em <b>+ Adicionar Foto</b> para começar o álbum.</p>';
}
$('#mfo').onchange = renderMur;
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  try {
    if (d.mv) { const [dir, id] = d.mv.split(':'); await api(`/api/docente/mural/${id}/mover`, { method: 'POST', body: { dir } }); await loadMur(); }
    if (d.mo) { const m = mural.find((x) => x.id === d.mo); await api('/api/docente/mural/' + m.id, { method: 'PUT', body: { visivel: !m.visivel } }); toast(m.visivel ? 'Foto ocultada do mural' : 'Foto visível no mural'); await loadMur(); }
    if (d.mx && confirm('Excluir esta foto do mural? Isso não pode ser desfeito.')) { await api('/api/docente/mural/' + d.mx, { method: 'DELETE' }); toast('Foto excluída'); await loadMur(); }
    if (d.me) abrirMur(mural.find((x) => x.id === d.me));
  } catch (er) { toast(er.message); }
});
// ---- formulário ----
const setPrev = (url) => { const i = $('#mpv'); i.hidden = !url; if (url) i.src = url; };
function abrirMur(m) {
  muralEdit = m ? m.id : null; muralFoto = null; mrf.reset(); $('#mperr').textContent = ''; $('#mmm').hidden = true; $('#mpf').value = '';
  $('#mmt').textContent = m ? 'Editar Foto do Mural' : 'Adicionar Foto ao Mural';
  $('#mol').innerHTML = [...new Set([...olims.map((o) => o.sigla), ...mural.map((x) => x.olimpiada)])].map((s) => `<option value="${esc(s)}">`).join('');
  mrf.elements.ano.value = new Date().getFullYear(); showErrors(mrf, {});
  if (m) { ['titulo', 'olimpiada', 'ano', 'medalha', 'turma', 'curso', 'frase'].forEach((k) => (mrf.elements[k].value = m[k] ?? '')); mrf.elements.visivel.checked = m.visivel; }
  setPrev(m && m.fotoUrl); mmb.classList.add('open'); mrf.elements.titulo.focus();
}
const fecharMur = () => mmb.classList.remove('open');
$('#novaf').onclick = () => abrirMur(); $('#mcx').onclick = $('#mmx').onclick = fecharMur; mmb.addEventListener('click', (e) => { if (e.target === mmb) fecharMur(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fecharMur(); });
$('#mpbtn').onclick = () => $('#mpf').click();
// Reduz a foto no próprio navegador (lado maior 1600 px, JPEG): fotos de celular passam fácil do limite de 2 MB.
async function reduzir(file) {
  const bmp = await createImageBitmap(file), k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  for (const q of [0.86, 0.75, 0.62]) { const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', q)); if (blob && blob.size <= 1.9 * 1024 * 1024) return blob; }
  throw new Error('Não foi possível reduzir esta foto. Tente outra.');
}
$('#mpf').onchange = async (e) => {
  const f = e.target.files[0], err = $('#mperr'); err.textContent = ''; if (!f) return;
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(f.type)) { err.textContent = 'Formato inválido. Use PNG, JPG ou WebP.'; e.target.value = ''; return; }
  try { muralFoto = await reduzir(f); setPrev(URL.createObjectURL(muralFoto)); } catch (er) { muralFoto = null; err.textContent = er.message; }
};
mrf.onsubmit = async (e) => {
  e.preventDefault(); $('#mmm').hidden = true;
  const b = Object.fromEntries(new FormData(mrf)); b.visivel = mrf.elements.visivel.checked;
  if (!muralEdit && !muralFoto) { $('#mperr').textContent = 'Escolha a foto do estudante.'; return; }
  const btn = $('button:not([type])', mrf); btn.disabled = true;
  try {
    const r = await api(muralEdit ? '/api/docente/mural/' + muralEdit : '/api/docente/mural', { method: muralEdit ? 'PUT' : 'POST', body: b });
    muralEdit = r.id; // se o envio da foto falhar, "Salvar" de novo edita este mesmo registro
    if (muralFoto) {
      const up = await fetch(`/api/docente/mural/${r.id}/foto`, { method: 'PUT', headers: { 'Content-Type': muralFoto.type || 'image/jpeg', Authorization: 'Bearer ' + sessionStorage.getItem('token') }, body: muralFoto });
      if (!up.ok) { loadMur(); throw new Error('Os dados foram salvos, mas a foto não: ' + ((await up.json().catch(() => ({}))).message || 'falha no envio.') + ' Escolha a foto de novo e salve.'); }
    }
    fecharMur(); toast('Salvo no Mural de Honra'); loadMur();
  } catch (er) { if (er.errors && Object.keys(er.errors).length) showErrors(mrf, er.errors); $('#mmm').textContent = er.message; $('#mmm').hidden = false; }
  finally { btn.disabled = false; }
};
