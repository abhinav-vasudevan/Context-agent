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
    <div className={`grid gap-6 ${compact ? '' : 'xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]'}`}>
      {/* providers */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2 content-start">
        {providers.map((x) => {
          const on = x.id === selected;
          const active = settings.ready && settings.provider === x.id;
          return (
            <button key={x.id} type="button" onClick={() => choose(x.id)}
              className={`text-left rounded-2xl border-2 p-4 transition-colors ${on ? 'border-brass bg-brass-tint' : 'border-line bg-panel hover:border-line-2'}`}>
              <div className="flex items-center gap-2">
                {x.kind === 'local' ? <Monitor size={17} className="text-brass" /> : <Cloud size={17} className="text-info" />}
                <span className="text-[16px] font-semibold text-ink">{x.name}</span>
                {active && <span className="ml-auto inline-flex items-center gap-1 text-[13px] font-medium text-ok"><Check size={14} /> In use</span>}
              </div>
              <p className="mt-1.5 text-[14px] text-ink-3 leading-snug">{x.blurb}</p>
              {x.has_key && <p className="mt-2 text-[13px] text-ink-2 inline-flex items-center gap-1.5"><KeyRound size={13} /> Key saved <span className="mono">{x.key_preview}</span></p>}
            </button>
          );
        })}
      </div>

      {/* details */}
      <div className="rounded-2xl border border-line bg-panel p-6 self-start">
        <h3 className="text-[20px] font-semibold text-ink">Connect {p.name}</h3>

        {p.needs_key ? (
          <div className="mt-5">
            <div className="flex items-center justify-between">
              <label htmlFor="api-key" className="text-[15px] font-medium text-ink-2">API key</label>
              <a href={p.key_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[14px]">Get an API key <ExternalLink size={13} /></a>
            </div>
            {usingSavedKey ? (
              <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-bg px-4 h-12">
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
                  className="field h-12 pr-12 mono text-[15px]" placeholder={`Paste your key (${p.key_hint})`}
                  value={key} onChange={(e) => { setKey(e.target.value); setCheck(null); }} />
                <button type="button" className="icon-btn absolute right-2 top-1/2 -translate-y-1/2" onClick={() => setShowKey((v) => !v)} aria-label={showKey ? 'Hide key' : 'Show key'}>
                  {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-5">
            <label htmlFor="ollama-url" className="text-[15px] font-medium text-ink-2">Ollama address</label>
            <input id="ollama-url" className="field h-12 mt-2 mono text-[15px]" value={ollamaUrl} onChange={(e) => { setOllamaUrl(e.target.value); setCheck(null); }} />
            <p className="mt-2 text-[14px] text-ink-3">No key needed. Install Ollama from <a href={p.key_url} target="_blank" rel="noreferrer">ollama.com</a>, then download a model, for example <span className="mono">ollama pull llama3.1:8b</span>.</p>
          </div>
        )}

        <button type="button" className="btn h-11 mt-5 text-[15px]" disabled={!canCheck || busy === 'check'} onClick={runCheck}>
          {busy === 'check' ? <LoaderCircle size={16} className="animate-spin" /> : <ShieldCheck size={16} />}
          {p.needs_key ? 'Check key and load models' : 'Find my local models'}
        </button>

        {check && !check.ok && (
          <p className="mt-4 flex items-start gap-2 rounded-xl bg-danger-tint px-4 py-3 text-[15px] text-danger-soft"><CircleAlert size={17} className="mt-0.5 flex-none" />{check.error}</p>
        )}
        {check?.ok && (
          <div className="mt-5">
            <p className="flex items-center gap-2 text-[15px] text-ok"><Check size={17} /> Connected. {modelOptions.length} model{modelOptions.length === 1 ? '' : 's'} available.</p>
            {modelOptions.length > 0 ? (
              <>
                <label htmlFor="model" className="block mt-4 text-[15px] font-medium text-ink-2">Model</label>
                <select id="model" className="field h-12 mt-2 text-[15px]" value={model} onChange={(e) => setModel(e.target.value)}>
                  {modelOptions.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </>
            ) : (
              <p className="mt-3 text-[14px] text-ink-3">No models found. {p.id === 'ollama' ? 'Download one with ollama pull, then check again.' : 'This key cannot use any chat models.'}</p>
            )}
          </div>
        )}

        {error && <p className="mt-4 text-[15px] text-danger-soft">{error}</p>}

        <div className="mt-6 pt-5 border-t border-line flex flex-wrap items-center gap-3">
          <button type="button" className="btn btn-primary h-11 px-6 text-[15px]" disabled={!check?.ok || !model || busy === 'save'} onClick={save}>
            {busy === 'save' ? <LoaderCircle size={16} className="animate-spin" /> : <Check size={16} />} Save and use this model
          </button>
          <span className="text-[14px] text-ink-3 inline-flex items-center gap-1.5 max-w-[46ch]">
            <ShieldCheck size={15} className="flex-none" />
            {p.needs_key ? `Your key stays on this computer and is only sent to ${p.name}.` : 'Everything runs on this computer.'}
          </span>
        </div>
      </div>
    </div>
  );
}
