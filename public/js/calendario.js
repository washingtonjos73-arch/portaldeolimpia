const q = $('#q'), area = $('#area'), st = $('#st');
let t;
async function load() {
  const d = await api('/api/olimpiadas?' + new URLSearchParams({ q: q.value, area: area.value, status: st.value }));
  $('#sub').textContent = `Acompanhe os prazos internos, datas das provas e resultados das ${d.total} competições.`;
  if (area.options.length < 2) area.innerHTML = '<option value="">Área: Todas</option>' + d.areas.map((a) => `<option>${esc(a)}</option>`).join('');
  $('#rows').innerHTML = d.itens.map((o) => `<tr><td class="first" data-l="Olimpíada"><b>${esc(o.sigla)}</b> — ${esc(o.nome)}</td><td data-l="Modalidade">${modTag(o)}</td>
    <td data-l="Prazo interno"><b>${fmt(o.prazo)}</b></td><td data-l="1ª Fase / Prova">${fmt(o.prova)}</td><td data-l="Resultados" class="mut">${fmt(o.resultado)}</td>
    <td data-l="Status">${badge(o.status)}</td><td data-l=""><a class="lk" href="/olimpiada/${o.id}">Ver Detalhes →</a></td></tr>`).join('') || '<tr><td class="empty">Nenhuma competição encontrada.</td></tr>';
}
q.oninput = () => { clearTimeout(t); t = setTimeout(load, 200); }; area.onchange = st.onchange = load; load();
