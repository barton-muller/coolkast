import { useEffect, useState } from 'react';
import { AppShell, type ShellView } from './AppShell';
import { BRAND } from './brand';
import { icon } from './icons';
import { useStore } from './store';
import { configured } from './sync';
import { Ico } from './ui';
import { useFamilyMirror } from './useShop';
import { Cook } from './views/Cook';
import { Family } from './views/Family';
import { Pantry } from './views/Pantry';
import { Recipe } from './views/Recipe';
import { Recipes } from './views/Recipes';
import { Settings } from './views/Settings';
import { Shop } from './views/Shop';
import { Week } from './views/Week';

const PAGES = {
  recipes: ['recipes', 'Recipes'], recipe: ['recipes', 'Recipe'], cook: ['recipes', 'Cook'], shop: ['shop', 'Shop'],
  week: ['week', 'Next 7 days'], pantry: ['pantry', 'Cupboard'], settings: ['settings', 'Settings'],
} as const;
type Page = keyof typeof PAGES;

const readFamily = () => {
  const m = /^#\/family\/([\w-]+)\.([\w-]+)$/.exec(location.hash);
  return m ? { shareId: m[1], secret: m[2] } : null;
};
const family = readFamily();

const read = (): { page: Page; id: string } => {
  const [page, id = ''] = location.hash.replace(/^#\/?/, '').split('?')[0].split('/');
  return { page: page in PAGES ? (page as Page) : 'recipes', id };
};

export function App() {
  return family ? <Family share={family} /> : <Main />;
}

function Main() {
  useFamilyMirror();
  const [route, setRoute] = useState(read);
  const { ready, status, undo, redo, canUndo, canRedo, sync, cfg } = useStore();
  useEffect(() => {
    const on = () => { setRoute(read()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  // A sign-in that returns to this page rewrites the address without a hashchange: read it again once the start is done.
  useEffect(() => { if (ready) setRoute(read()); }, [ready]);
  const [view, title] = PAGES[route.page];
  useEffect(() => { document.title = `${title} - ${BRAND.name}`; }, [title]);
  if (!ready) return null;
  if (route.page === 'cook') return <Cook id={route.id} />;

  const views: ShellView[] = [
    { id: 'recipes', label: 'Recipes', icon: icon('menu_book') },
    { id: 'week', label: 'Week', icon: icon('calendar_month') },
    { id: 'shop', label: 'Shop', icon: icon('shopping_cart') },
    { id: 'pantry', label: 'Cupboard', icon: icon('kitchen') },
    { id: 'settings', label: 'Settings', icon: icon('settings'), badge: configured(cfg) ? 0 : 1 },
  ];
  const cloud = { off: ['cloud_off', configured(cfg) ? 'Not synced' : 'Set up sync'], idle: ['cloud_done', 'Synced'], syncing: ['sync', 'Syncing'], error: ['sync_problem', 'Sync failed'] }[status];
  const actions = (
    <>
      <button className={`sync ${status}`} onClick={() => (status === 'off' ? (location.hash = '#/settings') : void sync())} aria-label={`${cloud[1]}. ${status === 'off' ? 'Open settings' : 'Sync now'}`}>
        <Ico n={cloud[0]} />{cloud[1]}
      </button>
      <m-icon-button aria-label="Undo" icon={icon('undo')} disabled={canUndo ? undefined : true} onClick={undo} />
      <m-icon-button aria-label="Redo" icon={icon('redo')} disabled={canRedo ? undefined : true} onClick={redo} />
    </>
  );

  return (
    <AppShell views={views} active={view} onChange={(v) => { location.hash = `#/${v}`; }} title={title} actions={actions}>
      {route.page === 'recipes' && <Recipes />}
      {route.page === 'recipe' && <Recipe key={route.id} id={route.id} />}
      {route.page === 'shop' && <Shop />}
      {route.page === 'week' && <Week />}
      {route.page === 'pantry' && <Pantry />}
      {route.page === 'settings' && <Settings />}
    </AppShell>
  );
}
