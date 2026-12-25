// Names the parser could not match. Saying what one is saves an alias, so it is asked once.
import { useState } from 'react';
import { slug } from '../model';
import { useStore } from '../store';
import { Section } from '../ui';
import { useShop } from '../useShop';

export function Names() {
  const { put } = useStore();
  const { entries } = useShop();
  const [values, setValues] = useState<Record<string, string>>({});
  const unknown = entries.filter((e) => !e.matched && e.uses.length);
  if (!unknown.length) return null;
  const save = (name: string) => {
    const canonical = values[name]?.trim().toLowerCase() || name;
    put('aliases', { id: slug(name), alias: name, canonical, deleted: false });
  };

  return (
    <Section title="Unknown ingredients">
      <p className="line">Planned recipes use these. Give the usual name, or keep it as it is.</p>
      {unknown.map((e) => (
        <div className="alias" key={e.name}>
          <m-textfield label={e.name} variant="outlined" value={values[e.name] ?? ''} onInput={(ev: any) => setValues((v) => ({ ...v, [e.name]: ev.target.value }))} />
          <m-button variant="text" onClick={() => save(e.name)}>{values[e.name]?.trim() ? 'Save' : 'Keep'}</m-button>
        </div>
      ))}
    </Section>
  );
}
