// Settings card: make or remove the family link.
import { useState } from 'react';
import { BRAND } from '../brand';
import { client } from '../family';
import { GACB_ENDPOINT } from '../gacb';
import { live } from '../model';
import { useStore } from '../store';
import { configured } from '../sync';
import { Section } from '../ui';

const api = client(GACB_ENDPOINT);
// The installed app has no web address of its own, so links always point at the published site.
const SITE = 'https://barton-muller.github.io/coolkast/';

export function Share() {
  const { state, cfg, put, remove } = useStore();
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const link = live(state.links)[0];
  const url = link ? `${SITE}#/family/${link.shareId}.${link.secret}` : '';
  const direct = configured(cfg) && cfg.kind !== 'gacb' ? cfg : null;

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setMessage('');
    try { await work(); } catch (e) { setMessage(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  };
  const create = () => run(async () => {
    const share = await api.create(`${direct!.server}/${direct!.repo}`, direct!.branch, BRAND.folder, token.trim());
    put('links', { id: 'family', ...share, deleted: false });
    setToken('');
  });
  const revoke = () => run(async () => { await api.revoke(link!); remove('links', 'family'); });
  const send = () => (navigator.share ? navigator.share({ url }) : navigator.clipboard.writeText(url).then(() => setMessage('Copied.'))).catch(() => {});

  return (
    <Section title="Family list">
      {link ? (
        <>
          <p className="line">Anyone with this link can see the shopping list, tick items and add to it. They cannot see recipes or the cupboard.</p>
          <p className="line link">{url}</p>
          <div className="actions-row">
            <m-button variant="filled" onClick={() => void send()}>Send link</m-button>
            <m-button variant="text" disabled={busy || undefined} onClick={() => void revoke()}>Turn off</m-button>
          </div>
        </>
      ) : direct ? (
        <>
          <p className="line">Make a fine-grained token on GitHub with Contents read and write on <code>{direct.repo}</code> only. The share service keeps it, encrypted with the link's secret.</p>
          <p className="line"><a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">Make a token</a></p>
          <m-textfield label="Token for sharing" variant="outlined" type="password" value={token} onInput={(e: any) => setToken(e.target.value)} />
          <m-button variant="filled" disabled={!token.trim() || busy || undefined} onClick={() => void create()}>Make link</m-button>
        </>
      ) : <p className="line">Connect a repo first.</p>}
      {message && <p className="line">{message}</p>}
    </Section>
  );
}
