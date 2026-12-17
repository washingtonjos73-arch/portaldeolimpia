// Ordem de exibição das olimpíadas:
//  1) Inscrições abertas: prazo interno mais próximo primeiro
//  2) Em breve: data da 1ª fase mais próxima primeiro
//  3) Encerradas: a mais recente primeiro
// Datas que não dá para ler (ex.: "Previsto: Junho") ou vazias ficam no fim do próprio grupo.
function dataDe(texto) {
  const s = String(texto || '');
  let m = s.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3]);
  m = s.match(/(\d{1,2})(?:\s*(?:a|à)\s*\d{1,2})?\s*\/\s*(\d{1,2})\s*\/\s*(\d{4})/); // "15/06/2026" ou "10 a 14/06/2026"
  return m ? Date.UTC(+m[3], +m[2] - 1, +m[1]) : null;
}
const primeiraFase = (o) => dataDe(o.etapas && o.etapas[0] && o.etapas[0].data) ?? dataDe(o.prova);
const GRUPO = { aberta: 0, breve: 1, encerrada: 2 };
function chave(o) {
  if (o.status === 'aberta') return dataDe(o.prazo) ?? primeiraFase(o);
  if (o.status === 'breve') return primeiraFase(o);
  return primeiraFase(o) ?? dataDe(o.prazo);
}
function ordenar(lista) {
  return [...lista].sort((a, b) => {
    const g = (GRUPO[a.status] ?? 3) - (GRUPO[b.status] ?? 3); if (g) return g;
    const ka = chave(a), kb = chave(b);
    if (ka === null && kb !== null) return 1;
    if (kb === null && ka !== null) return -1;
    if (ka !== kb) return a.status === 'encerrada' ? kb - ka : ka - kb;
    return String(a.sigla).localeCompare(String(b.sigla), 'pt-BR');
  });
}
module.exports = { ordenar, dataDe };
