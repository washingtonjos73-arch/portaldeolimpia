const f = $('#f'), msg = $('#msg'); bindPw();
const fail = (m) => { msg.textContent = m; msg.hidden = false; };
if (f && f.id === 'f' && location.pathname === '/docente/login') f.onsubmit = async (e) => {
  e.preventDefault(); msg.hidden = true;
  try { const r = await api('/api/docente/login', { method: 'POST', body: Object.fromEntries(new FormData(f)) });
    sessionStorage.setItem('token', r.token); sessionStorage.setItem('docente', JSON.stringify(r.docente)); location.href = '/docente';
  } catch (er) { if (er.errors?.pendente) { sessionStorage.setItem('pendente', er.errors.email); location.href = '/docente/analise'; } else fail(er.message); }
};
if (location.pathname === '/docente/cadastro') f.onsubmit = async (e) => {
  e.preventDefault(); msg.hidden = true;
  try { const d = await api('/api/docente/cadastro', { method: 'POST', body: Object.fromEntries(new FormData(f)) });
    sessionStorage.setItem('pendente', d.email); location.href = '/docente/analise';
  } catch (er) { showErrors(f, er.errors); fail(er.message); }
};
if (location.pathname === '/docente/analise') (async () => {
  const email = sessionStorage.getItem('pendente'); if (!email) return (location.href = '/docente/login');
  try { const d = await api('/api/docente/status?email=' + encodeURIComponent(email));
    if (d.status === 'aprovado') { $('#box h1').textContent = 'Cadastro aprovado'; $('#box .sub').textContent = 'Seu acesso foi liberado. Entre com seu e-mail e senha.'; }
    $('#dados').innerHTML = `<div class="row"><span class="mut">Docente</span><b>Prof. ${esc(d.nome)}</b></div><div class="row"><span class="mut">E-mail</span><span>${esc(d.email)}</span></div><div class="row"><span class="mut">SIAPE</span><span>${esc(d.siape)}</span></div>
    <div class="row"><span class="mut">Status</span><span class="badge ${d.status === 'aprovado' ? 'b-green' : 'b-yellow'}">${d.status === 'aprovado' ? 'Aprovado' : 'Aguardando aprovação'}</span></div>`;
  } catch (er) { $('#dados').textContent = er.message; }
})();
