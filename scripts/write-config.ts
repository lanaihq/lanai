// Writes apps/florida-calculator/config.js from env vars: SUPABASE_URL, SUPABASE_ANON_KEY (public key only),
// LANAI_PROVIDERS (optional, comma list of enabled providers), LANAI_COUNT ('1' turns on count.js; spec 10 R9). Run by the deploy step; never commit the output.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'apps', 'florida-calculator', 'config.js');
const env: Record<string, string> = {};
for (const k of ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'LANAI_PROVIDERS', 'LANAI_COUNT']) if (process.env[k]) env[k] = process.env[k];
if ((env.SUPABASE_ANON_KEY || '').startsWith('sb_secret_') || /service_role/i.test(JSON.stringify(env)) || /"role"\s*:\s*"service_role"/.test(Buffer.from((env.SUPABASE_ANON_KEY || '').split('.')[1] || '', 'base64url').toString()))
  throw new Error('SUPABASE_ANON_KEY looks like a service_role key; refusing to write it into a public file');
fs.writeFileSync(out, `window.LANAI_ENV = ${JSON.stringify(env)};\n`);
console.log(`wrote ${path.relative(process.cwd(), out)} (${Object.keys(env).length} values)`);
