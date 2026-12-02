import { useState } from 'react';
import { ArrowLeft, Check, CircleAlert, Cpu, KeyRound, Keyboard, LoaderCircle, Server } from 'lucide-react';
import { api } from '../services/api';
import { TitleBar } from '../components/Shell';

const PROVIDERS = [
  { id: 'ollama', name: 'Ollama', kind: 'Local', note: 'Runs on this machine. Private, free, no key needed.' },
  { id: 'groq', name: 'Groq', kind: 'Cloud', note: 'Fast hosted open models. Configured in config.py today.' },
  { id: 'gemini', name: 'Google Gemini', kind: 'Cloud', note: 'Configured in config.py today.' },
  { id: 'anthropic', name: 'Anthropic Claude', kind: 'Cloud', note: 'Bring your own API key.', soon: true },
  { id: 'openai', name: 'OpenAI', kind: 'Cloud', note: 'Bring your own API key.', soon: true },
];

const SHORTCUTS = [
  ['Ctrl K', 'Command palette'], ['Ctrl P', 'Go to file'], ['Ctrl L', 'Focus the agent'], ['Ctrl `', 'Toggle the terminal panel'],
  ['Ctrl B', 'Toggle the sidebar'], ['Ctrl Shift E', 'Explorer'], ['Ctrl Shift F', 'Search in workspace'], ['Ctrl Shift L', 'Toggle the agent panel'],
  ['Ctrl W', 'Close the editor tab'], ['Enter', 'Send to the agent'], ['Shift Enter', 'New line in the composer'],
];

export default function Settings({ health, onBack, onRefreshHealth }) {
  const [section, setSection] = useState('model');
  const o = health?.ollama;
  const active = o?.llm_provider || 'ollama';
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  async function changeModel(id) {
    setSaving(true); setMsg('');
    try { await api.updateModel(id); await onRefreshHealth(); setMsg('Model updated.'); } catch (e) { setMsg(e.message); } finally { setSaving(false); }
  }

  return (
    <div className="h-full flex flex-col">
      <TitleBar crumbs={['Settings']} onHome={onBack} />
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-[980px] mx-auto px-4 sm:px-8 py-8 sm:py-10 grid grid-cols-1 md:grid-cols-[200px_minmax(0,1fr)] gap-6 md:gap-10">
          <nav className="space-y-0.5">
            <button className="btn btn-ghost h-7 mb-4 -ml-2" onClick={onBack}><ArrowLeft size={13} /> Back</button>
            {[['model', 'Model and API keys', Cpu], ['shortcuts', 'Keyboard shortcuts', Keyboard]].map(([id, label, Icon]) => (
              <button key={id} onClick={() => setSection(id)} className={`w-full flex items-center gap-2 h-8 px-2.5 rounded-md text-[12.5px] ${section === id ? 'bg-hover text-ink' : 'text-ink-3 hover:text-ink-2'}`}>
                <Icon size={14} className={section === id ? 'text-brass' : ''} /> {label}
              </button>
            ))}
          </nav>

          {section === 'model' ? (
            <section>
              <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-ink">Model and API keys</h1>
              <p className="mt-1.5 text-[13px] text-ink-3 max-w-[62ch] leading-relaxed">The model is the agent's brain: a stronger model writes more correct code. Context Agent's planning, context handling and checks work the same with any of them.</p>

              <div className="mt-6 rounded-xl border border-line-2 bg-panel px-4 py-3.5 flex items-center gap-3">
                <Server size={16} className="text-brass" />
                <div className="min-w-0">
                  <div className="text-2xs text-ink-3">In use now</div>
                  <div className="text-[13.5px] text-ink mono truncate">{o?.model_name || 'Not connected'} <span className="text-ink-3 font-sans">· {PROVIDERS.find((p) => p.id === active)?.name || active}</span></div>
                </div>
                <span className={`ml-auto inline-flex items-center gap-1.5 text-xs ${o?.ollama_running ? 'text-ok' : 'text-danger'}`}>
                  {o?.ollama_running ? <Check size={13} /> : <CircleAlert size={13} />}
                  {o?.ollama_running ? (o?.model_available === false ? 'Model not pulled' : 'Connected') : 'Offline'}
                </span>
              </div>
              {o?.error && <p className="mt-2 text-xs text-[#e3a49d]">{o.error}</p>}

              {active === 'ollama' && (
                <p className="mt-3 text-xs text-ink-3 max-w-[62ch] leading-relaxed">
                  To use another local model, pull it with <code className="mono text-ink-2">ollama pull &lt;model&gt;</code> and set <code className="mono text-ink-2">OLLAMA_MODEL</code> in <code className="mono text-ink-2">config.py</code>, then restart the backend. A model picker arrives with the bring-your-own-key update.
                </p>
              )}
              {active === 'groq' && (o?.available_models || []).length > 0 && (
                <div className="mt-4 flex items-center gap-3">
                  <label className="text-xs text-ink-3" htmlFor="model">Groq model</label>
                  <select id="model" className="field h-8 py-0 w-auto" value={o.model_name} disabled={saving} onChange={(e) => changeModel(e.target.value)}>
                    {o.available_models.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                  {saving && <LoaderCircle size={14} className="animate-spin text-ink-3" />}
                  {msg && <span className="text-2xs text-ink-3">{msg}</span>}
                </div>
              )}

              <h2 className="mt-9 text-[13px] font-semibold text-ink">Providers</h2>
              <div className="mt-3 rounded-xl border border-line divide-y divide-line">
                {PROVIDERS.map((p) => (
                  <div key={p.id} className="flex items-center gap-3 px-4 py-3">
                    <KeyRound size={14} className={p.id === active ? 'text-brass' : 'text-ink-4'} />
                    <div className="min-w-0">
                      <div className="text-[13px] text-ink flex items-center gap-2">{p.name} <span className="text-2xs text-ink-4">{p.kind}</span></div>
                      <div className="text-2xs text-ink-3">{p.note}</div>
                    </div>
                    <span className="ml-auto text-2xs">
                      {p.id === active ? <span className="text-ok inline-flex items-center gap-1"><Check size={12} /> Active</span>
                        : p.soon ? <span className="text-ink-3">Next update</span> : <span className="text-ink-3">Set in config.py</span>}
                    </span>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-xs text-ink-3 max-w-[62ch] leading-relaxed">Pasting your own Anthropic or OpenAI key here is the next feature being built. Keys will be stored only on this machine and sent only to the provider you choose.</p>
            </section>
          ) : (
            <section>
              <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-ink">Keyboard shortcuts</h1>
              <div className="mt-6 rounded-xl border border-line divide-y divide-line">
                {SHORTCUTS.map(([k, d]) => (
                  <div key={k} className="flex items-center px-4 h-10">
                    <span className="text-[13px] text-ink-2">{d}</span>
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
