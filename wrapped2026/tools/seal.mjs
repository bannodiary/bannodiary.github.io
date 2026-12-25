// Seals each friend's private part (Dump photos, who they are seen with, shared groups) with AES-256-GCM.
// stdin: [{ in: "plain file", out: "sealed file", key: "base64url, 32 bytes" }]. Sealed file = iv(12) + ciphertext + tag(16).
// The key is only in the friend's own link (#k=...), never in the site or the repo.
import { createCipheriv, randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
for (const j of JSON.parse(readFileSync(0, 'utf8'))) {
  const key = Buffer.from(j.key, 'base64url'); if (key.length !== 32) throw new Error('bad key length');
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key, iv);
  writeFileSync(j.out, Buffer.concat([iv, c.update(readFileSync(j.in)), c.final(), c.getAuthTag()]));
}
