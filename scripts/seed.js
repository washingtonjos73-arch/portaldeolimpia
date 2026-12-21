// npm run seed  → cria olimpíadas de exemplo e a conta da coordenação (somente se não existirem)
require('dotenv').config();
const bcrypt = require('bcryptjs');
const supabase = require('../supabase');
const { derivar, textoFases } = require('../src/data/etapas');
const O = (id, sigla, nome, eixo, status, modalidade, participacao, prazo, prova, resultado, publico, exige, fases) =>
  ({ id, sigla, nome, eixo, status, modalidade, participacao, prazo, prova, resultado, publico, exige_equipe: exige, fases: fases || null, docs: [], etapas: derivar({ fases, prova }) });
(async () => {
  const lista = [
    O('omif', 'OMIF', 'Olimpíada de Matemática das IFs', 'Matemática e Lógica', 'aberta', 'Presencial', 'Individual', '2026-05-20', '2026-06-15', '2026-07-10', 'Ensino Médio / Técnico Integrado', false, '2 Fases'),
    O('obg', 'OBG', 'Olimpíada Brasileira de Geografia', 'Humanas e Linguagens', 'aberta', 'Online', 'Equipes de 3', '2026-05-28', '10 a 14/06/2026', '2026-07-02', 'Ensino Médio / Técnico Integrado', true),
    O('obmep', 'OBMEP', 'Olimpíada Brasileira de Matemática', 'Matemática e Lógica', 'aberta', 'Presencial', 'Individual', '2026-05-30', '2026-06-03', '2026-07-18', 'Ensino Fundamental II / Médio', false, '2 Fases'),
    O('mobfog', 'MOBFOG', 'Mostra Brasileira de Foguetes', 'Ciências e Astronomia', 'breve', 'Presencial', 'Equipes', 'Previsto: Junho', '20 a 24/08/2026', '2026-09-15', 'Ensino Fundamental / Médio', true),
    O('oche', 'OCHE', 'Olimpíada de Ciências Humanas do Ceará', 'Humanas e Linguagens', 'breve', 'Online', 'Individual', 'Previsto: Julho', '2026-09-12', '2026-10-08', 'Ensino Médio', false),
    O('obap', 'OBAP', 'Olimpíada Brasileira de Agropecuária', 'Técnica e Gestão', 'breve', 'Híbrida', 'Equipes de 3', 'Previsto: Julho', '—', '—', 'Técnico Integrado', true),
    O('canguru', 'Canguru', 'Canguru de Matemática Brasil', 'Matemática e Lógica', 'encerrada', 'Presencial ou Online', 'Individual', '2026-03-10', '2026-03-20', '2026-04-25', 'Ensino Fundamental / Médio', false),
  ];
  let r = await supabase.from('olimpiadas').upsert(lista, { onConflict: 'id', ignoreDuplicates: true });
  if (r.error) throw r.error;
  const email = process.env.COORD_EMAIL || 'coordenacao@ifce.edu.br', senha = process.env.COORD_SENHA || 'admin1234';
  const ja = await supabase.from('docentes').select('id').eq('email', email).maybeSingle();
  if (!ja.data) {
    r = await supabase.from('docentes').insert({ nome: 'Coordenação de Competições', email, siape: '1000001', campus: 'Campus Crato', perfil: 'Coordenação', senha_hash: bcrypt.hashSync(senha, 10), status: 'aprovado' });
    if (r.error) throw r.error;
    console.log(`Coordenação criada: ${email} / ${senha} (troque a senha depois)`);
  }
  console.log('Seed concluído.');
})().catch((e) => { console.error('Falha no seed:', e.message); process.exit(1); });
