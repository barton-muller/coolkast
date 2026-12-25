// A family link end to end against a local copy of git-as-backend-central (cloned next to this repo) and a fake GitHub.
import { fakes } from 'git-as-backend/testing';
import worker from '../../git-as-backend-central/src/index.js';
import { client } from '../src/family.ts';

let failed = 0;
const check = (name, ok) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`); if (!ok) failed++; };
const rejects = (p) => p.then(() => false, () => true);

const fake = fakes.github();
const list = { 'list-onion': { id: 'list-onion', item: 'onion', amount: '2', updatedAt: 1 } };
fake.seed({ 'coolkast/shared.json': `${JSON.stringify(list)}\n`, 'coolkast/recipes/secret.md': '# Secret', 'coolkast/pantry.json': '{}' });

const kv = new Map();
const env = { SESSION_SIGNING_SECRET: 'test', ALLOWED_ORIGINS: 'https://app.test', fetch: fake.fetch, SHARES: { get: async (k) => kv.get(k) ?? null, put: async (k, v) => void kv.set(k, v) } };
const viaWorker = (url, init) => worker.fetch(new Request(url, { ...init, headers: { ...init.headers, Origin: 'https://app.test' } }), env);

const api = client('https://share.test', viaWorker);
const share = await api.create('https://github.com/me/data', 'main', 'coolkast', 'token');
check('the visitor reads the list', (await api.sync(share, []))['list-onion'].item === 'onion');

const tick = { id: 'f-1', item: 'onion', by: 'Gran', done: true, updatedAt: 2 };
check('the visitor can add a tick', (await api.sync(share, [tick]))['f-1'].done === true);

const raw = async (op, opArgs) => {
  const post = async (path, body) => (await viaWorker(`https://share.test${path}`, { method: 'POST', headers: {}, body: JSON.stringify(body) })).json();
  const { sessionToken } = await post(`/shares/${share.shareId}/join`, { secret: share.secret });
  const out = await post(`/shares/${share.shareId}/proxy`, { sessionToken, secret: share.secret, op, opArgs });
  if (out.error) throw new Error(out.error);
  return out;
};
const everything = await raw('readFiles', {});
check('nothing but shared.json can be read', Object.keys(everything.files).join() === 'shared.json');
check('a list entry cannot be changed', await rejects(raw('write', { changes: { 'shared.json': JSON.stringify({ ...list, 'list-onion': { ...list['list-onion'], amount: '9' } }) } })));
check('a list entry cannot be removed', await rejects(raw('write', { changes: { 'shared.json': '{}' } })));
check('other files cannot be written', await rejects(raw('write', { changes: { 'pantry.json': '{}' } })));
await api.revoke(share);
check('a revoked link stops working', await rejects(api.sync(share, [])));
process.exit(failed ? 1 : 0);
