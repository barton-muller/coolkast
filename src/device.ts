// Who is ticking: a random id and a name, kept on this device only.
import { BRAND } from './brand';
import { id } from './model';

export interface Device { id: string; name: string }
const KEY = `${BRAND.storage}-device`;

export function device(): Device {
  const saved = localStorage.getItem(KEY);
  if (saved) return JSON.parse(saved) as Device;
  const d = { id: id(), name: 'Phone 1' };
  d.name = `Phone ${d.id.slice(0, 2)}`;
  localStorage.setItem(KEY, JSON.stringify(d));
  return d;
}

export const renameDevice = (name: string) => localStorage.setItem(KEY, JSON.stringify({ ...device(), name }));
