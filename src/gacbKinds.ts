import type { Kind } from './model.ts';

// What gacb sharing (src/gacb.ts, src/views/gacb/) needs to know about this app's data. App-owned: edit it when you change the kinds in model.ts.
// label: shown in the share dialog. tick: the boolean field a share may flip without edit rights (omit when there is none).
// fields: the fields of a record, so a share that may create records can only write those.
export interface KindInfo { label: string; tick?: string; fields: { field: string; valueType: 'boolean' | 'string' }[] }

const text = (...names: string[]) => names.map((field) => ({ field, valueType: 'string' as const }));
const flags = (...names: string[]) => names.map((field) => ({ field, valueType: 'boolean' as const }));

export const GACB_KINDS: Record<Kind, KindInfo> = {
  recipes: { label: 'Recipes', fields: text('text') },
  pantry: { label: 'Cupboard', fields: text('name', 'status') },
  plan: { label: 'Week plan', fields: flags('planned', 'weekly', 'bought') },
  extras: { label: 'Extras', fields: text('name') },
  ticks: { label: 'Ticks', tick: 'done', fields: [...text('item', 'by'), ...flags('done')] },
  skips: { label: 'Already got', fields: text('item') },
  aliases: { label: 'Names', fields: text('alias', 'canonical') },
  shared: { label: 'Shared list', fields: [...text('item', 'by'), ...flags('done', 'add')] },
  links: { label: 'Family link', fields: text('shareId', 'secret') },
};
