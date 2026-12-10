import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowUpRight, Check, ChevronDown, CircleHelp, Clock3, Code2, ExternalLink, LoaderCircle, Play, ShieldCheck, Sparkles, TerminalSquare, X } from 'lucide-react';
import './styles.css';

const starterCode = `import math

values = [1, 2, 3, 4, 5]
print("numbers:", values)
print("sum:", sum(values))
print("factorial(5):", math.factorial(5))`;

function App() {
  const [prompt, setPrompt] = useState('Calculate the sum of the first five integers and the factorial of 5.');
  const [code, setCode] = useState(starterCode);
  const [run, setRun] = useState(null);
  const [running, setRunning] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [serviceStatus, setServiceStatus] = useState('checking');
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/health').then((response) => response.json()).then((data) => setServiceStatus(data.status)).catch(() => setServiceStatus('offline'));
  }, []);

  async function execute() {
    setRunning(true);
    setError('');
    setRun(null);
    try {
      const response = await fetch('/api/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, code }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || 'The sandbox run could not be started.');
      setRun(data);
    } catch (err) {
      setError(err.message || 'Unable to reach the sandbox server.');
    } finally {
      setRunning(false);
    }
  }

  async function generateCode() {
    setGenerating(true);
    setError('');
    try {
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || 'Code generation failed.');
      setCode(data.code);
      setRun(null);
    } catch (err) {
      setError(err.message || 'Unable to generate code.');
    } finally {
      setGenerating(false);
    }
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#"><span className="brand-mark">n</span><span>Nebius <b>Sandbox</b></span></a>
        <div className="top-meta"><span className="beta-pill">BETA</span><span className="divider" /><span className="crumb">Playground</span><a className="docs-link" href="https://docs.tokenfactory.nebius.com/sandboxes/overview" target="_blank" rel="noreferrer">Docs <ExternalLink size={14} /></a><button className="icon-button" aria-label="Help"><CircleHelp size={18} /></button></div>
      </header>

      <div className="content">
        <div className="page-heading"><div><div className="eyebrow"><span className="live-dot" /> SANDBOX PLAYGROUND</div><h1>Run code in isolation.</h1><p>Describe what you want, inspect the code, then run it in an on-demand sandbox.</p></div><div className="connection"><span className={`connection-dot ${serviceStatus}`} />{serviceStatus === 'ready' ? 'Backend connected' : serviceStatus === 'needs_credentials' ? 'Credentials needed' : serviceStatus === 'offline' ? 'Backend offline' : 'Connecting'}</div></div>

        <section className="workspace-card">
          <div className="workspace-top"><div className="workspace-title"><span className="workspace-icon"><Code2 size={17} /></span><div><strong>New run</strong><small>Python · isolated environment</small></div></div><div className="runtime-select"><span className="python-mark">Py</span> Python 3.12 <ChevronDown size={15} /></div></div>
          <div className="prompt-area"><div className="prompt-label-row"><label htmlFor="prompt">YOUR PROMPT</label><button className="generate-button" onClick={generateCode} disabled={generating || running || !prompt.trim()}>{generating ? <LoaderCircle className="spin" size={13} /> : <Sparkles size={13} />}{generating ? 'Generating…' : 'Generate code'}</button></div><textarea id="prompt" value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder="What should this code do?" rows="2" /></div>
          <div className="editor-head"><div><Code2 size={15} /><span>main.py</span><span className="file-type">PYTHON</span></div><span className="editor-hint">Edit the script before running</span></div>
          <div className="editor-wrap"><div className="line-numbers">{code.split('\n').map((_, index) => <span key={index}>{index + 1}</span>)}</div><textarea className="code-editor" aria-label="Python code to execute" spellCheck="false" value={code} onChange={(event) => setCode(event.target.value)} /></div>
          <div className="workspace-bottom"><div className="trust-note"><ShieldCheck size={15} /> Runs in a fresh, isolated sandbox</div><button className="run-button" onClick={execute} disabled={running || generating || !prompt.trim() || !code.trim()}>{running ? <LoaderCircle className="spin" size={16} /> : <Play size={15} fill="currentColor" />}{running ? 'Starting sandbox…' : 'Run in sandbox'}<span className="shortcut">↵</span></button></div>
        </section>

        <section className="result-section"><div className="result-heading"><div><h2>Run output</h2><p>{run ? 'Latest sandbox execution' : 'Your execution results will appear here'}</p></div>{run && <div className="run-stats"><span className={run.exit_code === 0 ? 'success-chip' : 'failed-chip'}>{run.exit_code === 0 ? <Check size={13} /> : <X size={13} />}{run.exit_code === 0 ? 'Completed' : `Exit code ${run.exit_code}`}</span><span><Clock3 size={14} /> {(run.duration_ms / 1000).toFixed(1)}s</span></div>}</div>
          {running ? <div className="empty-result running-state"><LoaderCircle className="spin" size={22} /><strong>Provisioning your sandbox</strong><span>Starting a fresh Python 3.12 environment and executing your script…</span></div> : error ? <div className="error-result"><X size={16} /><div><strong>Run unavailable</strong><span>{error}</span></div></div> : run ? <div className="output-grid"><div className="output-panel"><div className="output-label"><TerminalSquare size={15} /> STDOUT</div><pre>{run.stdout || <span className="muted">No output</span>}</pre></div><div className="output-panel"><div className="output-label">STDERR</div><pre>{run.stderr || <span className="muted">No errors</span>}</pre></div></div> : <div className="empty-result"><span className="empty-terminal"><TerminalSquare size={21} /></span><strong>Nothing here yet</strong><span>Run your script to see the output from your isolated environment.</span></div>}
          {run && <details className="execution-details"><summary>Execution details <ChevronDown size={14} /></summary><div><span>Prompt</span><p>{run.prompt}</p><span>Executed script</span><pre>{run.code}</pre></div></details>}
        </section>

        <footer><div><span className="lock-dot"><ShieldCheck size={14} /></span><span>Each run starts in an isolated environment. Your API key stays on the server.</span></div><a href="https://docs.tokenfactory.nebius.com/sandboxes/overview" target="_blank" rel="noreferrer">About sandboxes <ArrowUpRight size={14} /></a></footer>
      </div>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);
