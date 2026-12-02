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

export default function Settings({ providers, onProvidersChange, onBack }) {
  const [section, setSection] = useState('model');
  const [saved, setSaved] = useState(false);
  const theme = useTheme();
  const current = providers?.providers?.find((p) => p.id === providers.provider);

  return (
    <div className="h-full flex flex-col">
      <TitleBar crumbs={['Settings']} onHome={onBack} />
      <div className="flex-1 overflow-y-auto">
        <div className="min-h-full px-4 sm:px-8 xl:px-14 py-8 sm:py-10 grid grid-cols-1 md:grid-cols-[250px_minmax(0,1fr)] gap-6 md:gap-12">
          <nav className="space-y-1">
            <button className="btn btn-ghost h-10 mb-4 -ml-2 text-[15px]" onClick={onBack}><ArrowLeft size={16} /> Back</button>
            {[['model', 'Model and API keys', Cpu], ['appearance', 'Appearance', Palette], ['shortcuts', 'Keyboard shortcuts', Keyboard]].map(([id, label, Icon]) => (
              <button key={id} onClick={() => setSection(id)}
                className={`w-full flex items-center gap-2.5 h-11 px-3 rounded-xl text-[15px] ${section === id ? 'bg-brass-tint text-ink font-medium' : 'text-ink-3 hover:text-ink hover:bg-hover'}`}>
                <Icon size={17} className={section === id ? 'text-brass' : ''} /> {label}
              </button>
            ))}
          </nav>

          {section === 'model' && (
            <section className="min-w-0">
              <h1 className="text-[32px] font-semibold tracking-[-0.02em] text-ink">Model and API keys</h1>
              <p className="mt-2 text-[16px] text-ink-3 max-w-[70ch] leading-relaxed">
                The model is the agent's brain. Choose a provider, paste your API key, check it, and pick a model. A stronger model writes more correct code.
              </p>
              {current && (
                <p className="mt-4 inline-flex items-center gap-2 rounded-xl bg-ok-tint px-4 py-2 text-[15px] text-ink">
                  <Check size={16} className="text-ok" /> Using <strong className="font-semibold">{providers.model || 'no model yet'}</strong> from {current.name}
                </p>
              )}
              {saved && <p className="mt-3 text-[15px] text-ok">Saved. New requests use this model right away.</p>}
              <div className="mt-8">
                {providers ? (
                  <ModelSetup settings={providers} onSaved={(s) => { onProvidersChange(s); setSaved(true); }} />
                ) : <p className="text-[15px] text-ink-3">Loading…</p>}
              </div>
            </section>
          )}

          {section === 'appearance' && (
            <section>
              <h1 className="text-[32px] font-semibold tracking-[-0.02em] text-ink">Appearance</h1>
              <div className="mt-8 grid gap-4 sm:grid-cols-2 max-w-[760px]">
                {[['light', 'Bright', 'White workspace with an emerald sidebar.', Sun], ['dark', 'Dark', 'Green-baize reading room for long sessions.', Moon]].map(([id, label, desc, Icon]) => (
                  <button key={id} onClick={() => setTheme(id)}
                    className={`text-left rounded-2xl border-2 p-5 ${theme === id ? 'border-brass bg-brass-tint' : 'border-line bg-panel hover:border-line-2'}`}>
                    <div className="flex items-center gap-2 text-[17px] font-semibold text-ink"><Icon size={18} className="text-brass" /> {label}
                      {theme === id && <Check size={16} className="ml-auto text-ok" />}</div>
                    <p className="mt-1.5 text-[15px] text-ink-3">{desc}</p>
                  </button>
                ))}
              </div>
            </section>
          )}

          {section === 'shortcuts' && (
            <section>
              <h1 className="text-[32px] font-semibold tracking-[-0.02em] text-ink">Keyboard shortcuts</h1>
              <div className="mt-8 max-w-[760px] rounded-2xl border border-line divide-y divide-line bg-panel">
                {SHORTCUTS.map(([k, d]) => (
                  <div key={k} className="flex items-center px-5 h-12">
                    <span className="text-[15px] text-ink-2">{d}</span>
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
