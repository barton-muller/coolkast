import type { ReactNode } from 'react';

export const Check = ({ checked, onChange, amount, note, children }: { checked: boolean; onChange: (on: boolean) => void; amount?: string; note?: string; children: ReactNode }) => (
  <>
    <div className="row">
      <m-checkbox checked={checked} onChange={(e: any) => onChange(!!e.target.checked)}>{children}</m-checkbox>
      {amount && <span className="amt">{amount}</span>}
    </div>
    {note && <div className="tag">{note}</div>}
  </>
);

export const Group = ({ title }: { title: string }) => <h3 className="group">{title}</h3>;

export function Seg<T extends string>({ options, value, onChange, label, small }: { options: readonly (readonly [T, string])[]; value: T; onChange: (v: T) => void; label: string; small?: boolean }) {
  return (
    <div className={small ? 'seg small' : 'seg'} role="group" aria-label={label}>
      {options.map(([v, text]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{text}</button>)}
    </div>
  );
}

export const Area = ({ label, value, onChange, rows = 6 }: { label: string; value: string; onChange: (v: string) => void; rows?: number }) => (
  <label className="area"><span>{label}</span><textarea rows={rows} value={value} onChange={(e) => onChange(e.target.value)} /></label>
);

export const go = (path: string) => { location.hash = `#/${path}`; };
