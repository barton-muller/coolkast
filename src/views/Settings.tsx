import { useState } from 'react';
import { device, renameDevice } from '../device';
import { live } from '../model';
import { useStore } from '../store';
import { Section } from '../ui';
import { useConnect } from './connect/useConnect';
import { ConnectSteps } from './connect/ConnectSteps';
import { Names } from './Names';
import { Share } from './Share';
import { About } from './settings/About';
import { Appearance } from './settings/Appearance';

export function Settings() {
  const { state, clearSamples } = useStore();
  const c = useConnect();
  const [name, setName] = useState(() => device().name);
  const samples = Object.values(state).flatMap((r) => Object.values(r)).filter((r: any) => r.sample).length;

  return (
    <>
      <Section title="Sync"><p className="line">Use a private repo: it will hold your recipes.</p><ConnectSteps c={c} /></Section>
      <Section title="This phone">
        <m-textfield label="Your name, shown on ticks" variant="outlined" value={name} onInput={(e: any) => { setName(e.target.value); if (e.target.value.trim()) renameDevice(e.target.value.trim()); }} />
      </Section>
      <Share />
      <Names />
      <Appearance />
      <Section title="Data">
        <p className="line">{live(state.recipes).length} recipes, {live(state.pantry).length} things in the cupboard.</p>
        {samples > 0 && (
          <>
            <p className="line">{samples} sample recipes are on this device only and are never written to your repo.</p>
            <m-button variant="outlined" onClick={clearSamples}>Clear sample data</m-button>
          </>
        )}
      </Section>
      <About />
      <p className="line">Ingredient names come from Open Food Facts, under the Open Database Licence.</p>
    </>
  );
}
