// Talks to git-as-backend-central for one file, shared.json. No React or browser APIs, so `npm test` can run it.
import type { Shared } from './model.ts';

export const FILE = 'shared.json';
export interface Share { shareId: string; secret: string }
type Records = Record<string, Shared>;

export const PERMISSION = {
  path: { kind: 'file', name: FILE },
  itemsKey: null,
  identity: 'none',
  // Add only: a visitor cannot change or remove anything that is already there.
  ops: [{ kind: 'addRecord', scope: 'any', fields: [
    { field: 'item', valueType: 'string', maxLength: 80 },
    { field: 'by', valueType: 'string', maxLength: 40 },
    { field: 'done', valueType: 'boolean' },
    { field: 'add', valueType: 'boolean' },
  ] }],
} as const;

export function client(endpoint: string, fetchImpl: typeof fetch = (...a) => fetch(...a)) {
  async function call<T>(path: string, body: unknown): Promise<T> {
    const res = await fetchImpl(`${endpoint}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) throw new Error(data.error ?? `error ${res.status}`);
    return data as T;
  }

  async function open(share: Share) {
    const { sessionToken } = await call<{ sessionToken: string }>(`/shares/${share.shareId}/join`, { secret: share.secret });
    return <T>(op: string, opArgs?: unknown) => call<T>(`/shares/${share.shareId}/proxy`, { sessionToken, secret: share.secret, op, opArgs });
  }

  return {
    create: (repoUrl: string, branch: string, folder: string, hostToken: string) =>
      call<Share>('/shares', { repoUrl, branch: branch || undefined, folder, hostToken, ownerId: 'coolkast', mode: 'peer', permission: PERMISSION }),
    revoke: (share: Share) => call(`/shares/${share.shareId}/revoke`, { secret: share.secret }),
    // Adds `pending` to the file and returns everything in it. Retries when someone else wrote first.
    async sync(share: Share, pending: Shared[]): Promise<Records> {
      const proxy = await open(share);
      for (let attempt = 0; ; attempt++) {
        const { revision, files } = await proxy<{ revision: string; files: Record<string, string> }>('readFiles', { paths: [FILE] });
        const records = JSON.parse(files[FILE] ?? '{}') as Records;
        const fresh = pending.filter((p) => !records[p.id]);
        if (!fresh.length) return records;
        const next = { ...records, ...Object.fromEntries(fresh.map((p) => [p.id, p])) };
        try {
          await proxy('write', { changes: { [FILE]: `${JSON.stringify(next, null, 2)}\n` }, message: 'Family edit', expectedRevision: revision });
          return next;
        } catch (e) {
          if (attempt >= 3 || !(e instanceof Error && e.message === 'conflict')) throw e;
        }
      }
    },
  };
}
