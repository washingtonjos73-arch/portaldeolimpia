// Script que envia os e-mails do portal pelo Gmail desta conta.
// 1) Troque o texto de SEGREDO por um texto longo e aleatório (o MESMO valor da variável APPS_SCRIPT_SECRET no Render).
// 2) Implante como "App da Web": executar como "Eu" e acesso para "Qualquer pessoa".
const SEGREDO = 'COLE_AQUI_UM_TEXTO_LONGO_E_ALEATORIO';

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.secret !== SEGREDO) return saida({ ok: false, erro: 'nao autorizado' });
    if (!/^[^\s@]+@ifce\.edu\.br$/i.test(d.to || '')) return saida({ ok: false, erro: 'destinatario nao permitido' }); // só e-mails @ifce.edu.br
    MailApp.sendEmail({ to: d.to, subject: String(d.subject || '').slice(0, 200), body: d.text || '', htmlBody: d.html || undefined,
      name: d.name || 'Portal de Olimpíadas IFCE Campus Crato' });
    return saida({ ok: true });
  } catch (err) {
    return saida({ ok: false, erro: String(err) });
  }
}

function saida(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Rode esta função UMA vez no editor (botão "Executar") para autorizar o envio de e-mails.
function autorizar() {
  Logger.log('Cota restante de e-mails hoje: ' + MailApp.getRemainingDailyQuota());
}
