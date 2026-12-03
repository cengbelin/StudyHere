'use strict';
// Bağımlılıksız küçük SMTP istemcisi (Gmail, Outlook, Yandex vb. için 465 SSL veya 587 STARTTLS).
const net = require('node:net');
const tls = require('node:tls');
const crypto = require('node:crypto');

function smtpConfigured() {
  return !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

function encodeHeader(s) {
  return /^[\x20-\x7e]*$/.test(s) ? s : '=?UTF-8?B?' + Buffer.from(s, 'utf8').toString('base64') + '?=';
}
function b64lines(s) {
  return Buffer.from(s, 'utf8').toString('base64').replace(/.{1,76}/g, '$&\r\n');
}
function addrOf(s) {
  const m = String(s).match(/<([^>]+)>/);
  return (m ? m[1] : s).trim();
}

function buildMessage({ from, to, subject, text, html }) {
  const boundary = 'yks-' + crypto.randomBytes(12).toString('hex');
  const fromName = String(from).match(/^(.*?)\s*</);
  const fromHeader = fromName && fromName[1] ? `${encodeHeader(fromName[1].replace(/"/g, ''))} <${addrOf(from)}>` : addrOf(from);
  const domain = addrOf(from).split('@')[1] || 'localhost';
  return [
    `From: ${fromHeader}`,
    `To: <${to}>`,
    `Subject: ${encodeHeader(subject)}`,
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${crypto.randomBytes(16).toString('hex')}@${domain}>`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    b64lines(text),
    `--${boundary}`,
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    b64lines(html || text),
    `--${boundary}--`,
    '',
  ].join('\r\n');
}

function sendMail({ to, subject, text, html }) {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT) || 465;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.MAIL_FROM || user;
  const secure = port === 465 || process.env.SMTP_SECURE === '1';
  const msg = buildMessage({ from, to, subject, text, html });

  return new Promise((resolve, reject) => {
    let sock;
    let buf = '';
    let waiter = null;
    let finished = false;
    const fail = err => { if (finished) return; finished = true; try { sock && sock.destroy(); } catch (e) {} reject(err); };
    const onData = chunk => {
      buf += chunk.toString('utf8');
      if (!waiter) return; // yanıt, okuyucu hazır olunca işlenir
      const lines = buf.split('\r\n');
      for (let i = 0; i < lines.length - 1; i++) {
        if (/^\d{3} /.test(lines[i]) || /^\d{3}$/.test(lines[i])) {
          const text = lines.slice(0, i + 1).join('\n');
          buf = lines.slice(i + 1).join('\r\n');
          const w = waiter; waiter = null;
          if (w) w({ code: Number(lines[i].slice(0, 3)), text });
          return;
        }
      }
    };
    const attach = s => {
      sock = s;
      s.setTimeout(20000, () => fail(new Error('SMTP zaman aşımı')));
      s.on('data', onData);
      s.on('error', fail);
    };
    const read = () => new Promise(r => { waiter = r; onData(''); });
    const cmd = async (line, ok, hide) => {
      sock.write(line + '\r\n');
      const res = await read();
      if (!ok.includes(res.code)) throw new Error(`SMTP ${hide ? '(gizli komut)' : line.split(' ')[0]} → ${res.text}`);
      return res;
    };

    const run = async () => {
      let res = await read();
      if (res.code !== 220) throw new Error('SMTP karşılama: ' + res.text);
      const me = 'yks-ajanda.local';
      await cmd('EHLO ' + me, [250]);
      if (!secure) {
        await cmd('STARTTLS', [220]);
        sock.removeListener('data', onData);
        const plain = sock;
        await new Promise((ok, bad) => {
          const t = tls.connect({ socket: plain, servername: host }, ok);
          t.on('error', bad);
          attach(t);
        });
        await cmd('EHLO ' + me, [250]);
      }
      await cmd('AUTH LOGIN', [334]);
      await cmd(Buffer.from(user).toString('base64'), [334], true);
      await cmd(Buffer.from(pass).toString('base64'), [235], true);
      await cmd(`MAIL FROM:<${addrOf(from)}>`, [250]);
      await cmd(`RCPT TO:<${to}>`, [250, 251]);
      await cmd('DATA', [354]);
      await cmd(msg.replace(/\r\n\./g, '\r\n..') + '\r\n.', [250]);
      try { sock.write('QUIT\r\n'); } catch (e) {}
      finished = true;
      sock.end();
      resolve(true);
    };

    const s = secure ? tls.connect({ host, port, servername: host }) : net.connect({ host, port });
    attach(s);
    s.once(secure ? 'secureConnect' : 'connect', () => run().catch(fail));
  });
}

module.exports = { sendMail, smtpConfigured, buildMessage };
