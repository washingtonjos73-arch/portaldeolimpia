const id = location.pathname.split('/').pop();
(async () => {
  let o;
  try { o = await api('/api/olimpiadas/' + id); await loadTurmas(); } catch (e) { $('#det').innerHTML = `<a class="back" href="/">← Voltar para todas as competições</a><p class="alert no">${esc(e.message)}</p>`; return; }
  document.title = o.sigla + ' • IFCE Campus Crato';
  const aberta = o.status === 'aberta';
  $('#det').innerHTML = `<a class="back" href="/">← Voltar para todas as competições</a>
  <div class="row" style="justify-content:flex-start;gap:8px">${badge(o.status)}${modTag(o)}<span class="mut" style="font-size:11px;align-self:center">${esc(o.publico)}</span></div>
  <div class="olyt big" style="margin-top:10px">${o.imagemUrl ? `<img src="${esc(o.imagemUrl)}" alt="Logo ${esc(o.sigla)}">` : ''}<h1 style="margin:0">${esc(o.sigla)} — ${esc(o.nome)}</h1></div>
  <div class="deadline"><div class="card a"><small>PRAZO LIMITE INTERNO (PORTAL IFCE)</small><strong>${fmt(o.prazo)}</strong><p class="mut" style="margin:6px 0 0;font-size:12px">Encerra antes do prazo oficial para triagem docente.</p></div>
  <div class="card b"><small>CRONOGRAMA OFICIAL DA ORGANIZAÇÃO</small><ul style="margin:0;padding-left:18px;line-height:1.8;font-size:12px">${(o.etapas || []).map((e) => `<li>${esc(e.nome)}: ${e.data ? fmt(e.data) : 'a definir'}</li>`).join('')}<li>Resultados: ${fmt(o.resultado)}</li></ul></div></div>
  <section class="card" id="docs"><h2>Provas Anteriores e Edital</h2>${o.docs.length ? `<div class="docs">${o.docs.map((d) => `<div class="doc"><span>📄 ${esc(d.titulo)}</span><a class="btn sm" href="${esc(d.url)}" target="_blank" rel="noopener">⬇ PDF</a></div>`).join('')}</div>` : '<p class="mut" style="font-size:12px">Os documentos ainda não foram publicados.</p>'}</section>
  ${aberta ? `<form class="card form f" id="f" novalidate><h2>Módulo de Pré-Inscrição Estudantil</h2><p class="notice" style="margin-top:10px"><b>Exclusivo para estudantes do IFCE Campus Crato.</b></p><p class="mut" style="font-size:12px;margin:0">Preencha os dados institucionais ${o.exigeEquipe ? 'da equipe ' : ''}para validação pela coordenação docente do campus.</p>
  <div class="fg"><div class="full"><label>Olimpíada Selecionada</label><input readonly value="${esc(o.sigla)} — ${esc(o.nome)}"></div>
  <div><label for="nome">Nome Completo (Idêntico ao RG) *</label><input id="nome" name="nome" placeholder="Ana Beatriz Silva Costa" autocomplete="name"><div class="err"></div></div>
  <div><label for="nascimento">Data de Nascimento *</label><input id="nascimento" name="nascimento" type="date"><div class="err"></div></div>
  <div><label for="cpf">CPF *</label><input id="cpf" name="cpf" placeholder="000.000.000-00" inputmode="numeric"><div class="err"></div></div>
  <div><label for="email">E-mail *</label><input id="email" name="email" type="email" placeholder="nome@aluno.ifce.edu.br"><div class="err"></div></div>
  <div><label for="telefone">Telefone / WhatsApp *</label><input id="telefone" name="telefone" placeholder="(88) 99999-9999" inputmode="tel"><div class="err"></div></div>
  <div><label for="turma">Curso / Série / Turma *</label><div class="duo"><select id="turma" name="turma" aria-label="Curso e ano"><option value="">Curso e ano…</option>${TURMAS.map((t) => `<option>${t}</option>`).join('')}</select><input id="turmaLetra" name="turmaLetra" maxlength="3" placeholder="Turma (A, B…)" aria-label="Letra da turma" autocapitalize="characters"></div><div class="err"></div></div>
  ${o.exigeEquipe ? '<div class="full team"><label for="equipe">Campo Condicional (Equipe): Nome da Equipe e Membros *</label><textarea id="equipe" name="equipe" rows="2" placeholder="Ex.: Equipe Cariri — Ana Beatriz, João Pedro, Lucas Rocha"></textarea><div class="err"></div></div>' : ''}</div>
  <label class="chk"><input type="checkbox" name="confirmaCampus"> <span>Confirmo que sou estudante do <b>IFCE Campus Crato</b>.</span></label><div class="err" id="cc"></div>
  <label class="chk"><input type="checkbox" name="consentimento"> <span>Autorizo o uso dos meus dados pela coordenação do IFCE exclusivamente para efetivação da inscrição oficial.</span></label><div class="err" id="ce"></div>
  <div class="alert no" id="msg" hidden></div><button class="btn pri" style="padding:11px 18px">Enviar Pré-Inscrição</button></form>`
  : `<div class="alert ${o.status === 'breve' ? 'ok' : 'no'}" style="margin-top:20px">${o.status === 'breve' ? 'As inscrições ainda não abriram. Edital previsto: ' + esc(o.prazo.replace('Previsto: ', '')) + '.' : 'As inscrições para esta olimpíada foram encerradas.'}</div>`}
  <div class="modal-bg" id="mb"><div class="modal sm" role="dialog" aria-modal="true"><div class="okic">✓</div><h2>Pré-inscrição realizada com sucesso!</h2><p class="mut" style="font-size:12px">Seus dados foram registrados para a triagem da coordenação do IFCE.</p><div class="sum" id="sum"></div>
  <div class="alert ok" style="text-align:left">Lembrete: a inscrição oficial no sistema da olimpíada será feita pela coordenação após o encerramento do prazo interno.</div>
  <div class="row"><a class="btn pri" style="flex:1" href="/">Voltar para Olimpíadas</a><a class="btn" style="flex:1" href="/calendario">Ver Calendário</a></div></div></div>`;
  const f = $('#f'); if (!f) return;
  f.elements.cpf.oninput = () => (f.elements.cpf.value = maskCPF(f.elements.cpf.value)); f.elements.telefone.oninput = () => (f.elements.telefone.value = maskTel(f.elements.telefone.value));
  f.onsubmit = async (e) => {
    e.preventDefault(); const btn = $('button', f), m = $('#msg'); m.hidden = true;
    const b = Object.fromEntries(new FormData(f)); b.consentimento = f.elements.consentimento.checked; b.confirmaCampus = f.elements.confirmaCampus.checked;
    const errs = {}; if (!b.consentimento) errs.consentimento = 'Autorização obrigatória.';
    btn.disabled = true;
    try {
      const r = await api(`/api/olimpiadas/${o.id}/inscricoes`, { method: 'POST', body: b });
      $('#sum').innerHTML = `<b>Olimpíada:</b> ${esc(r.olimpiada)}<br><b>Estudante:</b> ${esc(r.estudante)}<br><b>Turma:</b> ${esc(r.turma)}<br><b>Status:</b> ${esc(r.status)}`;
      $('#mb').classList.add('open'); f.reset(); showErrors(f, {});
    } catch (er) { showErrors(f, er.errors); $('#ce').textContent = er.errors.consentimento || ''; $('#cc').textContent = er.errors.confirmaCampus || ''; m.textContent = er.message; m.hidden = false; }
    btn.disabled = false;
  };
})();
