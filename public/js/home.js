const q = $('#q'), area = $('#area'), st = $('#st'), list = $('#list');
let t;
async function load() {
  const p = new URLSearchParams({ q: q.value, area: area.value, status: st.value });
  const d = await api('/api/olimpiadas?' + p);
  if (area.options.length < 2) area.innerHTML = `<option value="">Área: Todas (${d.total})</option>` + d.areas.map((a) => `<option>${esc(a)}</option>`).join('');
  list.innerHTML = d.itens.map((o) => `<article class="card oly"><div class="row">${badge(o.status)}${modTag(o)}</div>
    <div class="olyt">${o.imagemUrl ? `<img src="${esc(o.imagemUrl)}" alt="" loading="lazy">` : ''}<div><h3>${esc(o.sigla)} — ${esc(o.nome)}</h3><div class="eixo">${esc(o.eixo)}</div></div></div><div class="chip">📅 ${prazoTxt(o)}</div>
    <div class="btns"><a class="btn pri" href="/olimpiada/${o.id}">Ver Detalhes →</a><a class="btn" href="/olimpiada/${o.id}#docs">Provas e Edital</a></div></article>`).join('') || '<p class="empty">Nenhuma competição encontrada. Ajuste a busca ou os filtros.</p>';
}
q.oninput = () => { clearTimeout(t); t = setTimeout(load, 200); }; area.onchange = st.onchange = load;
load();
