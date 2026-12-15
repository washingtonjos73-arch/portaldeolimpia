const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (d) => /^\d{4}-\d\d-\d\d$/.test(d || '') ? d.split('-').reverse().join('/') : (d || '—');
const ST = { aberta: ['Inscrições Abertas', 'b-green'], breve: ['Em Breve', 'b-yellow'], encerrada: ['Encerradas', 'b-gray'] };
let TURMAS = [];
const loadTurmas = async () => { TURMAS = await api('/api/turmas'); };
const badge = (st) => `<span class="badge ${ST[st][1]}">${ST[st][0]}</span>`;
const modTag = (o) => `<span class="badge b-blue">${esc(o.modalidade)}${o.participacao !== 'Individual' ? ' (' + esc(o.participacao) + ')' : ''}${o.fases ? ' (' + o.fases + ')' : ''}</span>`;
const prazoTxt = (o) => /^\d{4}/.test(o.prazo) ? 'Prazo interno: ' + fmt(o.prazo).slice(0, 5) : (o.status === 'breve' ? 'Edital previsto: ' + o.prazo.replace('Previsto: ', '') : 'Prova aplicada em ' + o.prova);

async function api(url, opt = {}) {
  const t = sessionStorage.getItem('token');
  const r = await fetch(url, { ...opt, headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: 'Bearer ' + t } : {}) },
    body: opt.body ? JSON.stringify(opt.body) : undefined });
  if (r.status === 204) return null;
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { if (r.status === 401 && t) { sessionStorage.clear(); location.href = '/docente/login'; } throw Object.assign(new Error(j.message || 'Erro inesperado.'), { errors: j.errors || {}, status: r.status }); }
  return j;
}
function toast(m) { const t = Object.assign(document.createElement('div'), { className: 'toast', textContent: m, role: 'status' }); document.body.append(t); setTimeout(() => t.remove(), 2800); }
const LOGO = '<svg viewBox="0 0 22 30" fill="#fff" role="img" aria-label="IFCE"><circle cx="3" cy="3" r="3"/><rect x="8" y="0" width="6" height="6" rx="1"/><rect x="16" y="0" width="6" height="6" rx="1"/><rect x="0" y="8" width="6" height="6" rx="1"/><rect x="8" y="8" width="6" height="6" rx="1"/><rect x="0" y="16" width="6" height="6" rx="1"/><rect x="8" y="16" width="6" height="6" rx="1"/><rect x="16" y="16" width="6" height="6" rx="1"/><rect x="0" y="24" width="6" height="6" rx="1"/><rect x="8" y="24" width="6" height="6" rx="1"/></svg>';
function shell(kind, active) {
  const h = $('#hdr'), logged = !!sessionStorage.getItem('token');
  if (kind === 'public') h.innerHTML = `<div class="wrap"><a class="brand" href="/">${LOGO}<span>IFCE • Portal de Olimpíadas Acadêmicas<small>Campus Crato</small></span></a>
    <nav class="nav"><a href="/" class="${active === 'o' ? 'on' : ''}">Olimpíadas</a><a href="/calendario" class="${active === 'c' ? 'on' : ''}">Calendário Unificado</a></nav>
    <div class="hdr-act"><a class="btn ghost" href="${logged ? '/docente' : '/docente/login'}">Painel Docente</a></div>
    <button class="burger" aria-label="Menu">☰</button></div>`;
  else if (kind === 'docente') h.innerHTML = `<div class="wrap"><a class="brand" href="/docente">${LOGO}<span>Painel Docente • IFCE<small>Campus Crato</small></span></a>
    <nav class="nav"><a href="/calendario">Calendário</a></nav><div class="hdr-act"><a class="btn ghost" href="/">Ver Portal Público</a><button class="btn ghost" id="sair">Sair</button></div>
    <button class="burger" aria-label="Menu">☰</button></div>`;
  else h.innerHTML = `<div class="wrap"><a class="brand" href="/">${LOGO}<span>IFCE • Portal de Olimpíadas Acadêmicas<small>Campus Crato</small></span></a><div class="hdr-act"><a class="btn ghost" href="/">← Voltar ao Portal</a></div><button class="burger" aria-label="Menu">☰</button></div>`;
  $('.burger', h).onclick = () => h.classList.toggle('open');
  const s = $('#sair'); if (s) s.onclick = async () => { try { await api('/api/docente/logout', { method: 'POST' }); } catch {} sessionStorage.clear(); location.href = '/'; };
  $('#ftr').innerHTML = '<div class="wrap"><span>Instituto Federal de Educação, Ciência e Tecnologia do Ceará (IFCE) • Campus Crato • Portal de Olimpíadas Acadêmicas</span><span>Pró-Reitoria de Ensino • Coordenação de Competições Científicas</span></div>';
}
function showErrors(form, errs) {
  $$('.err', form).forEach((e) => (e.textContent = '')); $$('.bad', form).forEach((e) => e.classList.remove('bad'));
  Object.entries(errs).forEach(([k, v]) => { const el = form.elements[k]; if (!el) return; el.classList.add('bad'); let n = el.parentElement; while (n && n !== form && !n.querySelector(':scope > .err')) n = n.parentElement; const e = n && n !== form ? n.querySelector(':scope > .err') : null; if (e) e.textContent = v; });
  const first = $('.bad', form); if (first) first.focus();
}
const maskCPF = (v) => v.replace(/\D/g, '').slice(0, 11).replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2');
const maskTel = (v) => v.replace(/\D/g, '').slice(0, 11).replace(/^(\d{2})(\d)/, '($1) $2').replace(/(\d{5})(\d{1,4})$/, '$1-$2');
function bindPw() { $$('.pw button').forEach((b) => (b.onclick = () => { const i = b.previousElementSibling; i.type = i.type === 'password' ? 'text' : 'password'; })); }



// Ícone da aba (favicon): garantido em todas as páginas que carregam este arquivo
(function () {
  [['icon', '/favicon.svg', 'image/svg+xml'], ['icon', '/favicon.ico', ''], ['apple-touch-icon', '/apple-touch-icon.png', '']].forEach(([rel, href, type]) => {
    if (document.head.querySelector(`link[href="${href}"]`)) return;
    const l = document.createElement('link'); l.rel = rel; l.href = href; if (type) l.type = type; document.head.append(l);
  });
})();