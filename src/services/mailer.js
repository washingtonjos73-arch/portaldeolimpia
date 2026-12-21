// Envio de e-mail (usado na recuperação de senha de docentes). Três formas, nesta ordem de prioridade:
//  1) Google Apps Script (envia pelo seu próprio Gmail, via HTTPS):  APPS_SCRIPT_URL + APPS_SCRIPT_SECRET
//  2) API do Brevo (HTTPS):                                           BREVO_API_KEY  (+ remetente verificado no Brevo)
//  3) SMTP (Gmail, etc.): SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS  (o plano gratuito do Render bloqueia as portas SMTP)
// Opcionais: MAIL_FROM (remetente; padrão = SMTP_USER) e APP_URL (endereço público do site, para os links).
// Sem nenhuma configuração, em desenvolvimento o e-mail é apenas impresso no terminal.
const nodemailer = require('nodemailer');
const PROD = process.env.NODE_ENV === 'production';
const NOME = 'Portal de Olimpíadas IFCE Campus Crato';

// Aceita valores digitados de forma imperfeita, como "https://gmail.com" ou "smtp.gmail.com/"
function normalizaHost(h) {
  const host = String(h || '').trim().replace(/^[a-z]+:\/\//i, '').replace(/\/.*$/, '').toLowerCase();
  return host === 'gmail.com' ? 'smtp.gmail.com' : host;
}
// MAIL_FROM pode ser "Nome <email>" ou só "email"; se faltar, usa SMTP_USER
function remetente() {
  const bruto = String(process.env.MAIL_FROM || '').trim();
  const m = bruto.match(/^"?([^"<]*?)"?\s*<([^>]+)>$/);
  if (m) return { nome: m[1].trim() || NOME, email: m[2].trim() };
  return { nome: NOME, email: bruto || String(process.env.SMTP_USER || '').trim() };
}
const smtpOk = () => !!(normalizaHost(process.env.SMTP_HOST) && process.env.SMTP_USER && process.env.SMTP_PASS);
const provedor = () => (process.env.APPS_SCRIPT_URL && process.env.APPS_SCRIPT_SECRET ? 'apps'
  : process.env.BREVO_API_KEY && remetente().email ? 'brevo' : smtpOk() ? 'smtp' : null);
const pronto = () => (PROD ? provedor() !== null : true);
// Endereço dos links: APP_URL, ou o endereço que o Render informa sozinho, ou o do próprio pedido
const baseUrl = (req) => (process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');

async function lerJson(r, quem) {
  const t = await r.text();
  try { return JSON.parse(t); } catch { throw new Error(`${quem}: resposta inesperada (HTTP ${r.status}). ${quem === 'Apps Script' ? 'Confira se a implantação está com acesso para "Qualquer pessoa" e se a URL termina em /exec.' : ''}`.trim()); }
}
async function viaAppsScript({ to, subject, text, html }) {
  const r = await fetch(process.env.APPS_SCRIPT_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, redirect: 'follow', signal: AbortSignal.timeout(25000),
    body: JSON.stringify({ secret: process.env.APPS_SCRIPT_SECRET, to, subject, text, html, name: remetente().nome }) });
  const j = await lerJson(r, 'Apps Script');
  if (!j.ok) throw new Error('Apps Script recusou o envio: ' + (j.erro || 'motivo não informado'));
}
async function viaBrevo({ to, subject, text, html }) {
  const s = remetente();
  const r = await fetch(process.env.BREVO_API_URL || 'https://api.brevo.com/v3/smtp/email', { method: 'POST', signal: AbortSignal.timeout(25000),
    headers: { 'api-key': process.env.BREVO_API_KEY, 'Content-Type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ sender: { name: s.nome, email: s.email }, to: [{ email: to }], subject, textContent: text, htmlContent: html }) });
  if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(`Brevo respondeu ${r.status}: ${j.message || 'sem detalhes'}`); }
}
let transporter;
async function viaSmtp({ to, subject, text, html }) {
  const port = Number(process.env.SMTP_PORT || 587), h = normalizaHost(process.env.SMTP_HOST);
  const pass = /gmail/.test(h) ? process.env.SMTP_PASS.replace(/\s+/g, '') : process.env.SMTP_PASS; // a senha de app do Google costuma ser copiada com espaços
  transporter ||= nodemailer.createTransport({ host: h, port, secure: port === 465, auth: { user: process.env.SMTP_USER, pass },
    connectionTimeout: 15000, greetingTimeout: 15000, socketTimeout: 30000 });
  const s = remetente();
  await transporter.sendMail({ from: `"${s.nome}" <${s.email}>`, to, subject, text, html });
}
async function enviar(msg) {
  const p = provedor();
  if (!p) {
    if (PROD) throw new Error('Nenhum serviço de e-mail configurado');
    console.log(`\n[E-MAIL DE TESTE — nenhum serviço de e-mail configurado]\nPara: ${msg.to}\nAssunto: ${msg.subject}\n${msg.text}\n`);
    return;
  }
  await ({ apps: viaAppsScript, brevo: viaBrevo, smtp: viaSmtp }[p])(msg);
}
module.exports = { enviar, pronto, baseUrl, normalizaHost, provedor };
