import { useMemo, useState } from 'react';
import { Check, CircleAlert, ExternalLink, Eye, EyeOff, KeyRound, LoaderCircle, Monitor, Cloud, ShieldCheck, Trash2 } from 'lucide-react';
import { api } from '../services/api';

/**
 * Connect a model, the way a customer does it: pick a provider, paste a key,
 * check it (lists the models the key can use — no cost), pick a model, save.
 * Nothing in the code or config changes; the backend stores the key locally.
 */
export default function ModelSetup({ settings, onSaved, compact = false }) {
  const providers = settings?.providers || [];
  const [selected, setSelected] = useState(settings?.provider || 'anthropic');
  const p = providers.find((x) => x.id === selected) || providers[0];

  const [key, setKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [replacing, setReplacing] = useState(false);
  const [ollamaUrl, setOllamaUrl] = useState(settings?.ollama_url || 'http://127.0.0.1:11434');
  const [check, setCheck] = useState(null); // { ok, models, suggested, error }
  const [model, setModel] = useState('');
  const [busy, setBusy] = useState(null); // 'check' | 'save' | 'remove'
  const [error, setError] = useState('');

  const choose = (id) => {
    setSelected(id); setKey(''); setShowKey(false); setReplacing(false); setCheck(null); setModel(''); setError('');
  };

  const usingSavedKey = p?.needs_key && p?.has_key && !replacing && !key;
  const canCheck = p && (!p.needs_key || key.trim() || p.has_key);

  async function runCheck() {
    setBusy('check'); setError(''); setCheck(null);
    try {
      const r = await api.testProvider(p.id, key.trim() || null, p.id === 'ollama' ? ollamaUrl : null);
      setCheck(r);
      if (r.ok) setModel(r.suggested || r.models[0] || '');
    } catch (e) { setCheck({ ok: false, error: e.message, models: [] }); }
    finally { setBusy(null); }
  }

  async function save() {
    setBusy('save'); setError('');
    try {
      const saved = await api.saveProvider({
        provider: p.id, model,
        apiKey: p.needs_key ? (key.trim() ? key.trim() : undefined) : undefined,
        ollamaUrl: p.id === 'ollama' ? ollamaUrl : undefined,
      });
      setKey(''); setReplacing(false);
      onSaved?.(saved);
    } catch (e) { setError(e.message); }
    finally { setBusy(null); }
  }

  async function removeKey() {
    setBusy('remove'); setError('');
    try {
      const saved = await api.removeProviderKey(p.id);
      setCheck(null); setModel('');
      onSaved?.(saved);
    } catch (e) { setError(e.message); }
    finally { setBusy(null); }
  }

  const modelOptions = useMemo(() => check?.models || [], [check]);
  if (!p) return null;

  return (
    <div className={`grid gap-6 items-start ${compact ? '' : 'lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.25fr)]'}`}>
      {/* providers: one list, one choice */}
      <div role="radiogroup" aria-label="Model provider" className="sheet overflow-hidden">
        {providers.map((x) => {
          const on = x.id === selected;
          const active = settings.ready && settings.provider === x.id;
          return (
            <button key={x.id} type="button" role="radio" aria-checked={on} onClick={() => choose(x.id)}
              className={`w-full text-left grid grid-cols-[20px_minmax(0,1fr)] gap-3 px-5 py-4 border-b border-line last:border-b-0 transition-colors ${on ? 'bg-violet-tint' : 'hover:bg-paper'}`}>
              <span className={`mt-[3px] w-[18px] h-[18px] rounded-full border-2 grid place-items-center ${on ? 'border-violet' : 'border-line-2'}`}>
                {on && <span className="w-2 h-2 rounded-full bg-violet" />}
              </span>
              <span className="min-w-0">
                <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <span className="text-[16px] font-semibold text-ink">{x.name}</span>
                  <span className="text-[12.5px] text-ink-3 inline-flex items-center gap-1">
                    {x.kind === 'local' ? <Monitor size={13} /> : <Cloud size={13} />}{x.kind === 'local' ? 'On this computer' : 'Cloud'}
                  </span>
                  {active && <span className="ml-auto inline-flex items-center gap-1 h-[22px] px-2 rounded-[3px] border border-ok/40 bg-ok-tint text-[12px] font-medium text-ok"><Check size={12} /> In use</span>}
                </span>
                <span className="block mt-1 text-[14px] text-ink-3 leading-snug">{x.blurb}</span>
                {x.has_key && <span className="mt-1.5 text-[13px] text-ink-2 inline-flex items-center gap-1.5"><KeyRound size={13} /> Key saved <span className="mono">{x.key_preview}</span></span>}
              </span>
            </button>
          );
        })}
      </div>

      {/* connect the chosen provider */}
      <div className="sheet">
        <div className="px-6 pt-5 pb-4 border-b border-line">
          <h3 className="font-wide text-[19px] font-semibold tracking-[-0.02em] text-ink">Connect {p.name}</h3>
          <p className="mt-1 text-[14px] text-ink-3">{p.needs_key ? 'Paste your API key, check it, then choose a model.' : 'Find the models installed on this computer, then choose one.'}</p>
        </div>
        <div className="px-6 py-5">
          {p.needs_key ? (
            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="api-key" className="text-[14px] font-medium text-ink-2">API key</label>
                <a href={p.key_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[14px]">Get an API key <ExternalLink size={13} /></a>
              </div>
              {usingSavedKey ? (
                <div className="mt-2 flex flex-wrap items-center gap-2 rounded-[5px] border border-line-2 bg-paper px-3.5 h-12">
                  <KeyRound size={16} className="text-ok" />
                  <span className="text-[15px] text-ink">Saved key <span className="mono">{p.key_preview}</span></span>
                  <span className="ml-auto flex gap-1">
                    <button type="button" className="btn btn-ghost h-9" onClick={() => setReplacing(true)}>Replace</button>
                    <button type="button" className="btn btn-ghost h-9 text-danger" onClick={removeKey} disabled={busy === 'remove'}><Trash2 size={14} /> Remove</button>
                  </span>
                </div>
              ) : (
                <div className="mt-2 relative">
                  <input id="api-key" type={showKey ? 'text' : 'password'} autoComplete="off" spellCheck={false}
                    className="field h-12 pr-12 mono text-[14.5px]" placeholder={`Paste your key (${p.key_hint})`}
                    value={key} onChange={(e) => { setKey(e.target.value); setCheck(null); }} />
                  <button type="button" className="icon-btn absolute right-2 top-1/2 -translate-y-1/2" onClick={() => setShowKey((v) => !v)} aria-label={showKey ? 'Hide the key' : 'Show the key'}>
                    {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div>
              <label htmlFor="ollama-url" className="text-[14px] font-medium text-ink-2">Ollama address</label>
              <input id="ollama-url" className="field h-12 mt-2 mono text-[14.5px]" value={ollamaUrl} onChange={(e) => { setOllamaUrl(e.target.value); setCheck(null); }} />
              <p className="mt-2 text-[14px] text-ink-3 leading-relaxed">No key needed. Install Ollama from <a href={p.key_url} target="_blank" rel="noreferrer">ollama.com</a>, then download a model, for example <span className="mono text-[13px]">ollama pull llama3.1:8b</span>.</p>
            </div>
          )}

          <button type="button" className="btn h-11 mt-5" disabled={!canCheck || busy === 'check'} onClick={runCheck}>
            {busy === 'check' ? <LoaderCircle size={16} className="animate-spin" /> : <ShieldCheck size={16} />}
            {p.needs_key ? 'Check key and load models' : 'Find my local models'}
          </button>

          {check && !check.ok && (
            <p className="mt-4 flex items-start gap-2 rounded-[5px] border border-danger/35 bg-danger-tint px-4 py-3 text-[14.5px] text-danger-soft"><CircleAlert size={17} className="mt-0.5 flex-none" />{check.error}</p>
          )}
          {check?.ok && (
            <div className="mt-5">
              <p className="flex items-center gap-2 text-[14.5px] text-ok"><Check size={17} /> Connected. {modelOptions.length} model{modelOptions.length === 1 ? '' : 's'} available.</p>
              {modelOptions.length > 0 ? (
                <>
                  <label htmlFor="model" className="block mt-4 text-[14px] font-medium text-ink-2">Model</label>
                  <select id="model" className="field h-12 mt-2 text-[15px]" value={model} onChange={(e) => setModel(e.target.value)}>
                    {modelOptions.map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>
                </>
              ) : (
                <p className="mt-3 text-[14px] text-ink-3">No models found. {p.id === 'ollama' ? 'Download one with ollama pull, then check again.' : 'This key cannot use any chat models.'}</p>
              )}
            </div>
          )}
          {error && <p className="mt-4 text-[14.5px] text-danger-soft">{error}</p>}
        </div>

        <div className="px-6 py-4 border-t border-line bg-paper/60 rounded-b-[6px] flex flex-wrap items-center gap-3">
          <button type="button" className="btn btn-primary h-11 px-5" disabled={!check?.ok || !model || busy === 'save'} onClick={save}>
            {busy === 'save' ? <LoaderCircle size={16} className="animate-spin" /> : <Check size={16} />} Save and use this model
          </button>
          <span className="text-[13.5px] text-ink-3 inline-flex items-center gap-1.5 max-w-[46ch]">
            <ShieldCheck size={15} className="flex-none" />
            {p.needs_key ? `Your key stays on this computer and is only sent to ${p.name}.` : 'Everything runs on this computer.'}
          </span>
        </div>
      </div>
    </div>
  );
}
