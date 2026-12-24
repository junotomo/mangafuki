import 'server-only';
import { appendFile } from 'node:fs/promises';
import { createTransport } from 'nodemailer';
import { requireEnv } from '@/env';

export interface Mail {
  to: string;
  subject: string;
  text: string;
}

/** Envia pela conta de `SMTP_USER`. Um Gmail pede uma senha de app no lugar da senha da conta. */
async function deliver(mail: Mail) {
  const user = requireEnv('SMTP_USER');
  const transport = createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: { user, pass: requireEnv('SMTP_PASSWORD') },
  });
  await transport.sendMail({ from: { name: 'MangaFuki', address: user }, ...mail });
}

/**
 * Entrega um e-mail por SMTP, quando ele está configurado.
 * Em desenvolvimento, a mensagem sai no terminal. Nos testes, vai para o arquivo `MAIL_OUTBOX`.
 */
export async function sendMail(mail: Mail) {
  if (process.env.MAIL_OUTBOX) {
    await appendFile(process.env.MAIL_OUTBOX, `${JSON.stringify(mail)}\n`);
  } else if (process.env.SMTP_USER) {
    await deliver(mail);
  } else if (process.env.NODE_ENV === 'development') {
    console.info(`\nE-mail para ${mail.to}\n${mail.subject}\n\n${mail.text}\n`);
  } else {
    // O texto traz um link secreto, por isso não vai para o registro.
    console.error('E-mail não enviado: falta configurar SMTP_USER e SMTP_PASSWORD.');
  }
}
