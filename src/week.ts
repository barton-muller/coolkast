// Which recipes are planned, and on which of the coming days. No React or browser APIs.
import type { Plan } from './model.ts';

export const toDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const weekday = (day: string) => new Date(`${day}T12:00`).getDay();

// Today and the six days after it.
export const nextDays = (from = new Date()) => Array.from({ length: 7 }, (_, i) => toDay(new Date(from.getFullYear(), from.getMonth(), from.getDate() + i)));

// Planned until it has been shopped for and its days have passed. A weekly recipe stays.
export function isPlanned(p: Plan | undefined, today: string): p is Plan {
  return !!p && !p.deleted && p.planned && (p.weekly || !p.bought || (p.days ?? []).some((d) => d >= today));
}

// A weekly recipe repeats on the weekdays it was put on.
export const isOn = (p: Plan, day: string) => (p.days ?? []).some((d) => d === day || (p.weekly && d < day && weekday(d) === weekday(day)));

export function setDay(p: Plan | undefined, id: string, day: string, on: boolean, today: string): Plan {
  const active = isPlanned(p, today);
  const days = (active ? (p.days ?? []) : []).filter((d) => d >= today || p!.weekly);
  const kept = days.filter((d) => d !== day && !(p?.weekly && weekday(d) === weekday(day)));
  return { id, planned: true, weekly: !!(active && p.weekly), bought: !!(active && p.bought), days: on ? [...kept, day].sort() : kept, updatedAt: 0, deleted: false };
}
