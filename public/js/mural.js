// Mural de Honra: álbum em que as páginas viram como num livro.
(() => {
  const MED = { ouro: ['Medalha de Ouro', 'Medalhista de Ouro', 'OURO'], prata: ['Medalha de Prata', 'Medalha de Prata', 'PRATA'], bronze: ['Medalha de Bronze', 'Medalha de Bronze', 'BRONZE'], mencao: ['Menção Honrosa', 'Menção Honrosa', 'MENÇÃO'] };
  const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.9 6.3 6.9.7-5.2 4.6 1.5 6.8L12 17l-6.1 3.4 1.5-6.8L2.2 9l6.9-.7z"/></svg>';
  const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wide = matchMedia('(min-width: 900px)');
  const stage = $('#stage'), bar = $('#bar'), rg = $('#rg');
  let all = [], nomes = {}, filt = { o: '', a: '' }, list = [], pages = [], dbl = wide.matches, pos = 0, busy = false, timer = null, playing = false;
  let book, pl, pr, btnPrev, btnNext;

  // ---- páginas ----
  const medClass = (m) => 'med-' + m.medalha;
  const seal = (m) => `<div class="seal ${medClass(m)}" aria-hidden="true"><i class="rose" style="clip-path:${ROSE}"></i><i class="rg"></i><span class="tx">${esc(MED[m.medalha][1])}<b>${esc(m.olimpiada)} ${m.ano}</b></span></div>`;
  const ROSE = 'polygon(' + Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * 2 * Math.PI, r = i % 2 ? 46 : 50; return `${(50 + r * Math.sin(a)).toFixed(1)}% ${(50 - r * Math.cos(a)).toFixed(1)}%`; }).join(',') + ')';
  const pIntro = () => `<div class="pgin intro"><div class="emb">${STAR}</div><div class="t2">IFCE • Campus Crato</div><div class="t1">Livro de Honra</div>
    <p>Aqui ficam registradas as conquistas dos nossos estudantes nas olimpíadas científicas e técnicas.</p>
    <div class="cnt"><div><b>${all.length}</b><span>Destaques</span></div><div><b>${new Set(all.map((m) => m.olimpiada)).size}</b><span>Olimpíadas</span></div></div>
    <div class="hint">${dbl ? 'Escolha um destaque ao lado, ou folheie o livro →' : 'Folheie o livro →'}</div><span class="pn">1</span></div>`;
  const pIndex = () => {
    const sig = (f) => `<button class="pill" data-f="o" data-v="${esc(f)}" aria-pressed="${filt.o === f}">${f ? esc(f) : 'Todas as olimpíadas'}</button>`;
    const anos = [...new Set(all.map((m) => m.ano))].sort((a, b) => b - a), olims = [...new Set(all.map((m) => m.olimpiada))].sort();
    return `<div class="pgin idx"><h2>Mural de Destaques</h2>
      <div class="pills">${['', ...olims].map(sig).join('')}</div>
      <div class="pills"><small>FILTRAR ANO:</small>${['', ...anos].map((a) => `<button class="pill" data-f="a" data-v="${a}" aria-pressed="${String(filt.a) === String(a)}">${a || 'Todos'}</button>`).join('')}</div>
      ${list.length ? `<div class="minis">${list.map((m) => `<button class="mini ${medClass(m)}" data-go="${esc(m.id)}" aria-label="${esc(m.titulo)}, ${esc(MED[m.medalha][0])}, ${esc(m.olimpiada)} ${m.ano}"><img src="${esc(m.fotoUrl)}" alt="" loading="lazy"><span class="nm">${esc(m.titulo)}</span><span class="md">${esc(MED[m.medalha][2])} • ${esc(m.olimpiada)}</span></button>`).join('')}</div>` : '<p class="none">Nenhum destaque com esses filtros.</p>'}
      <span class="pn">2</span></div>`;
  };
  const pPhoto = (m, n) => `<div class="pgin photo ${medClass(m)}"><div class="frame ${medClass(m)}"><img src="${esc(m.fotoUrl)}" alt="Foto de ${esc(m.titulo)}">${seal(m)}</div>
    <div class="who">${m.turma ? `<span class="turma">${esc(m.turma)}</span>` : ''}<h2>${esc(m.titulo)}</h2>${m.frase ? `<p class="q">“${esc(m.frase)}”</p>` : ''}</div><span class="pn">${n}</span></div>`;
  const pInfo = (m, k, n) => {
    const viz = [1, 2].map((d) => list[(k + d) % list.length]).filter((x, i, a) => x && x.id !== m.id && a.indexOf(x) === i);
    return `<div class="pgin info ${medClass(m)}"><span class="rib">${esc(MED[m.medalha][0])}</span><h3>${esc(m.olimpiada)} • ${m.ano}</h3>
      ${nomes[m.olimpiada.toLowerCase()] ? `<p class="oname">${esc(nomes[m.olimpiada.toLowerCase()])}</p>` : ''}
      <dl><dt>Destaque</dt><dd>${esc(m.titulo)}</dd>${m.curso ? `<dt>Curso</dt><dd>${esc(m.curso)}</dd>` : ''}${m.turma ? `<dt>Turma</dt><dd>${esc(m.turma)}</dd>` : ''}</dl>
      ${m.frase ? `<blockquote>“${esc(m.frase)}”</blockquote>` : ''}
      <div class="art ${medClass(m)}" aria-hidden="true"><div class="disc"><span>${esc(MED[m.medalha][2])}</span>${STAR}</div></div>
      ${viz.length ? `<div class="also"><small>Também no mural</small><div class="circles">${viz.map((v) => `<button class="circ ${medClass(v)}" data-go="${esc(v.id)}" aria-label="Ver ${esc(v.titulo)}"><img src="${esc(v.fotoUrl)}" alt="" loading="lazy"><span>${esc(v.titulo.split(/ e |,/)[0])}</span><em>${esc(MED[v.medalha][2])} • ${esc(v.olimpiada)}</em></button>`).join('')}</div></div>` : ''}
      <span class="pn">${n}</span></div>`;
  };
  function montar() {
    pages = [pIntro(), pIndex()];
    list.forEach((m, k) => { pages.push(pPhoto(m, 2 * k + 3)); pages.push(pInfo(m, k, 2 * k + 4)); });
  }
  const side = (i) => (i % 2 ? 'R' : 'L');
  const total = () => (dbl ? Math.ceil(pages.length / 2) : pages.length);
  const frame = (i) => pages[i] || '';

  // ---- exibição ----
  function mostrar() {
    if (dbl) { pl.dataset.s = 'L'; pr.dataset.s = 'R'; pl.innerHTML = frame(pos * 2); pr.innerHTML = frame(pos * 2 + 1); }
    else { pr.dataset.s = side(pos); pr.innerHTML = frame(pos); }
    const t = total(); $('#cnt').textContent = `${pos + 1} / ${t}`; rg.max = t - 1; rg.value = pos;
    book.classList.toggle('start', pos === 0); book.classList.toggle('end', pos === t - 1);
    btnPrev.disabled = $('#prevb').disabled = $('#first').disabled = pos === 0; btnNext.disabled = pos === t - 1;
    const k = dbl ? pos - 1 : Math.floor((pos - 2) / 2);
    $('#live').textContent = k >= 0 && list[k] ? `${list[k].titulo}, ${MED[list[k].medalha][0]}, ${list[k].olimpiada} ${list[k].ano}. Página ${pos + 1} de ${t}.` : (pos === 0 ? 'Capa do Livro de Honra.' : 'Mural de destaques.');
    precarrega();
  }
  function precarrega() { const k = (dbl ? pos : Math.floor(pos / 2)); [k, k + 1].forEach((j) => { const m = list[j]; if (m) new Image().src = m.fotoUrl; }); }
  const face = (cls, s, html, sh) => `<div class="face ${cls}" data-s="${s}">${html}<i class="sh" style="opacity:${sh}"></i></div>`;
  const ease = 'cubic-bezier(.45,.05,.25,1)';
  async function virar(to) {
    const t = total(); to = Math.max(0, Math.min(t - 1, to));
    if (busy || to === pos) return; busy = true;
    const fwd = to > pos, dur = reduz ? 0 : Math.min(1100, 760 + Math.abs(to - pos) * 40);
    const fl = document.createElement('div'); fl.className = 'fl ' + (fwd ? 'fwd' : 'bwd'); fl.setAttribute('inert', '');
    let rot;
    if (dbl) {
      if (fwd) { fl.innerHTML = face('fr', 'R', frame(pos * 2 + 1), 0) + face('bk', 'L', frame(to * 2), 0); pr.innerHTML = frame(to * 2 + 1); rot = [0, -180]; }
      else { fl.innerHTML = face('fr', 'L', frame(pos * 2), 0) + face('bk', 'R', frame(to * 2 + 1), 0); pl.innerHTML = frame(to * 2); rot = [0, 180]; }
    } else {
      if (fwd) { fl.innerHTML = face('fr', side(pos), frame(pos), 0) + face('bk', 'R', '', 0); pr.dataset.s = side(to); pr.innerHTML = frame(to); rot = [0, -180]; }
      else { fl.innerHTML = face('fr', side(to), frame(to), 0) + face('bk', 'R', '', 0); rot = [-180, 0]; }
    }
    book.append(fl);
    if (dur) {
      const o = { duration: dur, easing: ease, fill: 'forwards' }, [a, b] = fl.querySelectorAll('.sh');
      const half = (x, y) => [{ opacity: x }, { opacity: y }];
      const anims = [fl.animate([{ transform: `rotateY(${rot[0]}deg)` }, { transform: `rotateY(${rot[1]}deg)` }], o)];
      if (dbl || fwd) { anims.push(a.animate(half(0, 0.5), o)); anims.push(b.animate(half(0.5, 0), o)); } else { anims.push(a.animate(half(0.5, 0), o)); anims.push(b.animate(half(0, 0.5), o)); }
      await anims[0].finished.catch(() => {});
    }
    fl.remove(); pos = to; busy = false; mostrar();
  }
  const ir = (to) => { reiniciaTimer(); return virar(to); };
  const irMural = (id) => { const k = list.findIndex((m) => m.id === id); if (k >= 0) ir(dbl ? k + 1 : 2 + 2 * k); };

  // ---- apresentação automática ----
  function reiniciaTimer() { clearTimeout(timer); if (playing) timer = setTimeout(() => { virar(pos >= total() - 1 ? 0 : pos + 1).then(reiniciaTimer); }, 6500); }
  function alternaPlay(on) {
    playing = on ?? !playing; $('#play').setAttribute('aria-pressed', playing); $('#playi').textContent = playing ? '❚❚' : '▶';
    $('#playt').textContent = playing ? 'Pausar apresentação' : 'Iniciar apresentação automática'; reiniciaTimer();
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearTimeout(timer); else reiniciaTimer(); });

  // ---- montagem ----
  function filtrar() { list = all.filter((m) => (!filt.o || m.olimpiada === filt.o) && (!filt.a || String(m.ano) === String(filt.a))); }
  function render() {
    stage.innerHTML = `<div class="stage"><button class="sidebtn" id="sp" aria-label="Página anterior"><b>‹</b><span>ANTERIOR</span></button>
      <div class="book ${dbl ? '' : 'single'}" id="book" tabindex="0" aria-label="Livro de Honra: use as setas do teclado para virar as páginas"><div class="pg pl" id="pl"></div><div class="pg pr" id="pr"></div><button class="hot l" aria-hidden="true" tabindex="-1"></button><button class="hot r" aria-hidden="true" tabindex="-1"></button><i class="ear"></i></div>
      <button class="sidebtn" id="sn" aria-label="Próxima página"><b>›</b><span>PRÓXIMO</span></button></div>`;
    book = $('#book'); pl = $('#pl'); pr = $('#pr'); btnPrev = $('#sp'); btnNext = $('#sn');
    btnPrev.onclick = () => ir(pos - 1); btnNext.onclick = () => ir(pos + 1);
    $('.hot.l', book).onclick = () => ir(pos - 1); $('.hot.r', book).onclick = () => ir(pos + 1);
    book.addEventListener('click', (e) => {
      const g = e.target.closest('[data-go]'); if (g) return irMural(g.dataset.go);
      const f = e.target.closest('[data-f]'); if (f) { filt[f.dataset.f] = f.dataset.v; filtrar(); montar(); mostrar(); }
    });
    let x0 = null;
    book.addEventListener('pointerdown', (e) => { x0 = e.clientX; });
    book.addEventListener('pointerup', (e) => { if (x0 === null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 50 && !e.target.closest('.minis')) ir(pos + (dx < 0 ? 1 : -1)); });
    bar.hidden = false; filtrar(); montar(); pos = Math.min(pos, total() - 1); mostrar();
  }
  $('#prevb').onclick = () => ir(pos - 1); $('#first').onclick = () => ir(0); $('#play').onclick = () => alternaPlay();
  rg.oninput = () => ir(+rg.value);
  $('#fs').onclick = () => { const el = $('#mural'); document.fullscreenElement ? document.exitFullscreen() : (el.requestFullscreen && el.requestFullscreen()); };
  document.addEventListener('keydown', (e) => {
    if (!book || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) && document.activeElement !== rg) return;
    if (e.key === 'ArrowRight') { ir(pos + 1); e.preventDefault(); } else if (e.key === 'ArrowLeft') { ir(pos - 1); e.preventDefault(); }
    else if (e.key === 'Home') ir(0); else if (e.key === 'End') ir(total() - 1); else if (e.key.toLowerCase() === 'f' && !e.ctrlKey && !e.metaKey) $('#fs').click();
  });
  wide.addEventListener('change', () => {
    if (!book || busy) return; const k = dbl ? pos - 1 : Math.floor((pos - 2) / 2); dbl = wide.matches;
    pos = k >= 0 ? (dbl ? k + 1 : 2 + 2 * k) : (dbl ? 0 : pos > 0 ? 1 : 0); render();
  });
  // poeira dourada ao fundo
  if (!reduz) { const d = $('#dust'); for (let i = 0; i < 38; i++) { const s = document.createElement('i'); s.style.cssText = `left:${Math.random() * 100}%;top:${Math.random() * 100}%;animation-delay:${(Math.random() * 4).toFixed(2)}s;animation-duration:${(3 + Math.random() * 4).toFixed(2)}s;transform:scale(${(0.5 + Math.random()).toFixed(2)})`; d.append(s); } }

  (async () => {
    try {
      const [m, o] = await Promise.all([api('/api/mural'), api('/api/olimpiadas').catch(() => ({ itens: [] }))]);
      all = m.itens; o.itens.forEach((x) => { nomes[x.sigla.toLowerCase()] = x.nome; });
    } catch (er) { stage.innerHTML = `<div class="mural-empty"><h2>Não foi possível abrir o álbum</h2><p>${esc(er.message)}</p></div>`; return; }
    if (!all.length) { stage.innerHTML = '<div class="mural-empty"><h2>O álbum está sendo preparado</h2><p>Em breve, aqui ficarão os nossos medalhistas. Volte para folhear o Livro de Honra.</p></div>'; return; }
    render();
  })();
})();
