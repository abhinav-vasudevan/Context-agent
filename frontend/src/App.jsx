import { useCallback, useEffect, useState } from 'react';
import Home from './pages/Home';
import Workspace from './pages/Workspace';
import Settings from './pages/Settings';
import { api } from './services/api';

/**
 * Three screens: Home (start + workspaces), Workspace (the IDE) and Settings.
 * The open workspace survives a page refresh: the backend keeps the session,
 * and the hash remembers which screen was showing.
 */
export default function App() {
  const [screen, setScreen] = useState(() => (window.location.hash === '#/settings' ? 'settings' : 'home'));
  const [back, setBack] = useState('home');
  const [project, setProject] = useState(null);
  const [autoPlan, setAutoPlan] = useState(false);
  const [health, setHealth] = useState(null);

  const refreshHealth = useCallback(async () => {
    try { setHealth(await api.health()); } catch { setHealth(null); }
  }, []);

  useEffect(() => {
    api.health().then(setHealth).catch(() => setHealth(null));
    if (window.location.hash === '#/workspace') {
      api.getProjectState().then((d) => { if (d.project) { setProject(d.project); setScreen('workspace'); } }).catch(() => {});
    }
  }, [refreshHealth]);

  useEffect(() => {
    const h = screen === 'workspace' ? '#/workspace' : screen === 'settings' ? '#/settings' : '#/';
    if (window.location.hash !== h) window.history.replaceState(null, '', h);
  }, [screen]);

  const open = useCallback((p, opts = {}) => {
    setProject(p);
    setAutoPlan(!!opts.autoPlan);
    setScreen('workspace');
  }, []);

  const o = health?.ollama;
  const model = o?.model_name ? `${o.llm_provider || 'ollama'} · ${o.model_name}` : null;

  if (screen === 'workspace' && project) {
    return (
      <Workspace key={project.workspace_path || project.project_id} project={project} autoPlan={autoPlan} model={model}
        onHome={() => setScreen('home')} onSettings={() => { setBack('workspace'); setScreen('settings'); }} />
    );
  }
  if (screen === 'settings') {
    return <Settings health={health} onRefreshHealth={refreshHealth} onBack={() => setScreen(back === 'workspace' && project ? 'workspace' : 'home')} />;
  }
  return <Home health={health} onOpen={open} onSettings={() => { setBack('home'); setScreen('settings'); }} />;
}
