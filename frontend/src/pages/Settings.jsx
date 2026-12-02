import { useState } from 'react';
import { ArrowLeft, Cpu, Keyboard, Palette, Sun, Moon, Check } from 'lucide-react';
import { TitleBar } from '../components/Shell';
import ModelSetup from '../components/ModelSetup';
import { setTheme, useTheme } from '../lib/theme';

const SHORTCUTS = [
  ['Ctrl K', 'Search files and commands'], ['Ctrl P', 'Go to file'], ['Ctrl L', 'Ask the agent'], ['Ctrl `', 'Show or hide the terminal'],
  ['Ctrl B', 'Show or hide the sidebar'], ['Ctrl Shift E', 'Files'], ['Ctrl Shift F', 'Search in the project'], ['Ctrl Shift L', 'Show or hide the agent'],
  ['Ctrl W', 'Close the open file'], ['Enter', 'Send to the agent'], ['Shift Enter', 'New line in the message box'],
];

const SECTIONS = [['model', 'Model and API keys', Cpu], ['appearance', 'Appearance', Palette], ['shortcuts', 'Keyboard shortcuts', Keyboard]];

export default function Settings({ providers, onProvidersChange, onBack }) {
  const [section, setSection] = useState('model');
  const [saved, setSaved] = useState(false);
  const theme = useTheme();
  const current = providers?.providers?.find((p) => p.id === providers.provider);

  return (
    <div className="h-full flex flex-col bg-paper">
      <TitleBar crumbs={['Settings']} onHome={onBack} />
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[1440px] min-h-full px-4 sm:px-8 py-10 sm:py-14 grid grid-cols-1 md:grid-cols-[230px_minmax(0,1fr)] gap-8 md:gap-14">
          <nav className="md:sticky md:top-6 self-start">
            <button className="btn btn-ghost h-9 mb-5 -ml-2" onClick={onBack}><ArrowLeft size={16} /> Back</button>
            <ul className="flex md:flex-col gap-1 overflow-x-auto">
              {SECTIONS.map(([id, label, Icon]) => (
                <li key={id}>
                  <button onClick={() => setSection(id)} aria-current={section === id ? 'page' : undefined}
                    className={`w-full flex items-center gap-2.5 h-10 px-3 rounded-[5px] text-[14.5px] whitespace-nowrap transition-colors ${section === id ? 'bg-bg text-ink font-medium shadow-[0_1px_0_rgb(17_19_24/.06),0_0_0_1px_rgb(var(--c-line-2))]' : 'text-ink-3 hover:text-ink hover:bg-ink/5'}`}>
                    <Icon size={16} className={section === id ? 'text-violet' : ''} /> {label}
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          {section === 'model' && (
            <section className="min-w-0">
              <h1 className="font-display text-[clamp(2rem,3vw,2.8rem)] leading-[1] text-ink">Model and API keys</h1>
              <p className="mt-4 text-[16px] text-ink-2 max-w-[68ch] leading-relaxed">
                The model is the agent’s brain. Choose a provider, paste your API key, check it and pick a model. A stronger model writes more correct code.
              </p>
              {current && providers.ready && (
                <p className="mt-5 inline-flex items-center gap-2 rounded-[5px] border border-ok/35 bg-ok-tint px-3.5 h-10 text-[14.5px] text-ink">
                  <Check size={16} className="text-ok" /> Using <span className="mono text-[13.5px]">{providers.model}</span> from {current.name}
                </p>
              )}
              {saved && <p className="mt-3 text-[14.5px] text-ok">Saved. New requests use this model right away.</p>}
              <div className="mt-8">
                {providers ? (
                  <ModelSetup settings={providers} onSaved={(s) => { onProvidersChange(s); setSaved(true); }} />
                ) : <p className="text-[15px] text-ink-3">Loading…</p>}
              </div>
            </section>
          )}

          {section === 'appearance' && (
            <section>
              <h1 className="font-display text-[clamp(2rem,3vw,2.8rem)] leading-[1] text-ink">Appearance</h1>
              <div role="radiogroup" aria-label="Theme" className="mt-8 grid gap-4 sm:grid-cols-2 max-w-[760px]">
                {[['light', 'Light', 'Drafting paper and ink. The default.', Sun], ['dark', 'Dark', 'A night sheet for long sessions.', Moon]].map(([id, label, desc, Icon]) => (
                  <button key={id} role="radio" aria-checked={theme === id} onClick={() => setTheme(id)}
                    className={`sheet text-left p-5 transition-colors ${theme === id ? 'outline outline-2 outline-violet outline-offset-[-1px]' : 'hover:border-line-2'}`}>
                    <div className="flex items-center gap-2 text-[16px] font-semibold text-ink"><Icon size={17} className="text-violet" /> {label}
                      {theme === id && <Check size={16} className="ml-auto text-violet" />}</div>
                    <p className="mt-1.5 text-[14.5px] text-ink-3">{desc}</p>
                  </button>
                ))}
              </div>
            </section>
          )}

          {section === 'shortcuts' && (
            <section>
              <h1 className="font-display text-[clamp(2rem,3vw,2.8rem)] leading-[1] text-ink">Keyboard shortcuts</h1>
              <div className="mt-8 max-w-[760px] sheet divide-y divide-line">
                {SHORTCUTS.map(([k, d]) => (
                  <div key={k} className="flex items-center px-5 h-12">
                    <span className="text-[14.5px] text-ink-2">{d}</span>
                    <span className="ml-auto flex gap-1">{k.split(' ').map((x) => <kbd key={x} className="kbd">{x}</kbd>)}</span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
