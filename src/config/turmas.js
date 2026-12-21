// Cursos e turmas do campus. Para mudar as opções do formulário, edite só este arquivo.
const CURSOS = ['Informática', 'Lazer', 'Agropecuária', 'Agroindústria'];
const ANOS = ['1º Ano', '2º Ano', '3º Ano'];
module.exports = CURSOS.flatMap((c) => ANOS.map((a) => `Técnico Integrado em ${c} — ${a}`));
