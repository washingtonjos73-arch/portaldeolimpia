// Fases (etapas) de uma olimpíada: lista de { nome, data }.
// Olimpíadas antigas (sem a coluna "etapas") são convertidas a partir de "fases" ("2 Fases") e "prova".
const ord = (i) => `${i + 1}ª Fase`;
function derivar({ etapas, fases, prova }) {
  if (Array.isArray(etapas) && etapas.length) return etapas.map((e) => ({ nome: e.nome || '', data: e.data || '' }));
  const n = Math.max(parseInt(fases, 10) || 1, 1);
  if (!prova && n === 1 && !fases) return [];
  return Array.from({ length: n }, (_, i) => ({ nome: ord(i), data: i === 0 ? prova || '' : '' }));
}
const textoFases = (etapas) => (etapas.length > 1 ? `${etapas.length} Fases` : undefined);
module.exports = { derivar, textoFases, ord };
