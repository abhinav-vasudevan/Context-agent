import { useCallback, useEffect, useState } from 'react';
import Home from './pages/Home';
import Workspace from './pages/Workspace';
import Settings from './pages/Settings';
import ModelSetup from './components/ModelSetup';
import { ThemeToggle, Wordmark } from './components/Shell';
import { api } from './services/api';

/**
 * Screens: first-run Setup (until a model is connected), Home, Workspace, Settings.
 * The open workspace survives a refresh: the backend keeps the session and the
 * hash remembers the screen.
 */
export default function App() {
  const [screen, setScreen] = useState(() => (window.location.hash === '#/settings' ? 'settings' : 'home'));
  const [back, setBack] = useState('home');
  const [project, setProject] = useState(null);
  const [autoPlan, setAutoPlan] = useState(false);
  const [health, setHealth] = useState(null);
  const [providers, setProviders] = useState(null);
  const [skipSetup, setSkipSetup] = useState(() => { try { return sessionStorage.getItem('ca.skipSetup') === '1'; } catch { return false; } });

  const refresh = useCallback(() => {
    api.health().then(setHealth).catch(() => setHealth(null));
    api.getProviders().then(setProviders).catch(() => setProviders(null));
  }, []);

  useEffect(() => {
    refresh();
    if (window.location.hash === '#/workspace') {
      api.getProjectState().then((d) => { if (d.project) { setProject(d.project); setScreen('workspace'); } }).catch(() => {});
    }
  }, [refresh]);

  useEffect(() => {
    const h = screen === 'workspace' ? '#/workspace' : screen === 'settings' ? '#/settings' : '#/';
    if (window.location.hash !== h) window.history.replaceState(null, '', h);
  }, [screen]);

  const open = useCallback((p, opts = {}) => {
    setProject(p);
    setAutoPlan(!!opts.autoPlan);
    setScreen('workspace');
  }, []);

  const onProvidersChange = useCallback((s) => { setProviders(s); api.health().then(setHealth).catch(() => {}); }, []);
  const current = providers?.providers?.find((p) => p.id === providers.provider);
  const model = providers?.model ? `${current?.name || providers.provider} · ${providers.model}` : null;

  // First run: a customer connects a model before anything else (can be skipped).
  if (providers && !providers.ready && !skipSetup && screen !== 'settings') {
    return (
      <div className="h-full overflow-y-auto bg-paper drafting-grid">
        <header className="mx-auto max-w-[1440px] h-16 px-4 sm:px-8 flex items-center">
          <Wordmark />
          <span className="ml-auto"><ThemeToggle /></span>
        </header>
        <main className="mx-auto max-w-[1440px] px-4 sm:px-8 pt-10 sm:pt-16 pb-20">
          <h1 className="font-display text-[clamp(2.4rem,4.4vw,4.2rem)] leading-[0.98] text-ink max-w-[16ch]">Connect a model to get started.</h1>
          <p className="mt-6 text-[clamp(1rem,1.2vw,1.12rem)] text-ink-2 max-w-[62ch] leading-relaxed">
            Context Agent needs an AI model to plan and write code. Use your own API key from Anthropic, OpenAI, Google or Groq, or run a model on this computer with Ollama. You can change it any time in Settings.
          </p>
          <div className="mt-10">
            <ModelSetup settings={providers} onSaved={onProvidersChange} />
          </div>
          <button className="btn btn-ghost h-10 mt-6 -ml-2" onClick={() => { try { sessionStorage.setItem('ca.skipSetup', '1'); } catch { /* ignore */ } setSkipSetup(true); }}>
            Skip for now
          </button>
        </main>
      </div>
    );
  }

  if (screen === 'workspace' && project) {
    return (
      <Workspace key={project.workspace_path || project.project_id} project={project} autoPlan={autoPlan} model={model}
        onHome={() => setScreen('home')} onSettings={() => { setBack('workspace'); setScreen('settings'); }} />
    );
  }
  if (screen === 'settings') {
    return <Settings providers={providers} onProvidersChange={onProvidersChange} onBack={() => setScreen(back === 'workspace' && project ? 'workspace' : 'home')} />;
  }
  return <Home health={health} providers={providers} onOpen={open} onSettings={() => { setBack('home'); setScreen('settings'); }} />;
}
