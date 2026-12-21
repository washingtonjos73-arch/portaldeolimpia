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
  try {
    const d = await api('/api/docente/status?email=' + encodeURIComponent(email));
    const [ic, bg, t, p, st, cl] = d.status === 'aprovado' ? ['✓', 'var(--gbg)', 'Cadastro aprovado', 'Seu acesso foi liberado. Entre com seu e-mail e senha.', 'Aprovado', 'b-green']
      : d.status === 'revogado' ? ['⚠', '#fdeceb', 'Acesso revogado', 'Procure a coordenação do portal para saber mais.', 'Revogado', 'b-gray']
      : ['⏳', 'var(--ybg)', 'Cadastro em análise', 'Recebemos o seu pedido. A coordenação vai conferir os seus dados e liberar o acesso. Volte e tente entrar mais tarde.', 'Aguardando aprovação', 'b-yellow'];
    $('#ic').textContent = ic; $('#ic').style.background = bg; $('#at').textContent = t; $('#ap').textContent = p;
    $('#dados').innerHTML = `<div class="row"><span class="mut">E-mail</span><span>${esc(d.email)}</span></div><div class="row"><span class="mut">Status</span><span class="badge ${cl}">${st}</span></div>`;
  } catch (er) { $('#at').textContent = 'Não encontramos o cadastro'; $('#ap').textContent = er.message; }
})();

if (location.pathname === '/docente/esqueci') f.onsubmit = async (e) => {
  e.preventDefault(); const b = $('#btn'), ok = $('#okm'); msg.hidden = true; ok.hidden = true; b.disabled = true;
  try { const r = await api('/api/docente/esqueci-senha', { method: 'POST', body: { email: f.elements.email.value } }); ok.textContent = r.message; ok.hidden = false; setTimeout(() => (b.disabled = false), 15000); }
  catch (er) { fail(er.message); b.disabled = false; }
};
if (location.pathname === '/docente/redefinir') {
  const token = new URLSearchParams(location.search).get('token') || ''; history.replaceState(null, '', '/docente/redefinir'); // tira o código da barra de endereço
  f.onsubmit = async (e) => {
    e.preventDefault(); const b = $('#btn'); msg.hidden = true; showErrors(f, {}); b.disabled = true;
    try {
      await api('/api/docente/redefinir-senha', { method: 'POST', body: { token, nova: f.elements.nova.value, confirmar: f.elements.confirmar.value } });
      $('#sub').textContent = 'Senha alterada! Agora você já pode entrar com a nova senha.'; $$('.f', f).forEach((x) => (x.hidden = true)); b.hidden = true; $('#fim').hidden = false;
    } catch (er) {
      showErrors(f, er.errors); fail(er.message); b.disabled = false;
      if (er.status === 400) { b.hidden = true; $('#fim').hidden = false; $('#irlogin').textContent = 'Pedir um novo link'; $('#irlogin').href = '/docente/esqueci'; }
    }
  };
}
