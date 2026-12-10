import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowUpRight, Check, CircleHelp, Clock3, Code2, ExternalLink, Eye, EyeOff, FileText, KeyRound, LoaderCircle, Play, RotateCcw, ShieldCheck, Sparkles, TerminalSquare, X } from 'lucide-react';
import './styles.css';

const agents = [
  { id: 'planner', name: 'Task planner', detail: 'Breaking down the request' },
  { id: 'coder', name: 'Code agent', detail: 'Writing a Python script' },
  { id: 'sandbox', name: 'Sandbox agent', detail: 'Executing the script in isolation' },
];

async function postJson(path, payload) {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.detail || 'The request could not be completed.');
  return data;
}

async function postForm(path, fields) {
  const body = new FormData();
  Object.entries(fields).forEach(([key, value]) => {
    if (value !== undefined && value !== null) body.append(key, value);
  });
  const response = await fetch(path, { method: 'POST', body });
  const data = await response.json();
  if (!response.ok) throw new Error(data.detail || 'The request could not be completed.');
  return data;
}

function App() {
  const [prompt, setPrompt] = useState('Print a friendly greeting and the current Python version.');
  const [code, setCode] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [projectId, setProjectId] = useState('');
  const [pdfFile, setPdfFile] = useState(null);
  const [pdfConsent, setPdfConsent] = useState(false);
  const [connection, setConnection] = useState(null);
  const [showKey, setShowKey] = useState(false);
  const [validating, setValidating] = useState(false);
  const [running, setRunning] = useState(false);
  const [serviceStatus, setServiceStatus] = useState('checking');
  const [agentStatus, setAgentStatus] = useState({});
  const [run, setRun] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/health').then((response) => response.json()).then(() => setServiceStatus('online')).catch(() => setServiceStatus('offline'));
  }, []);

  async function validateConnection(event) {
    event.preventDefault();
    setValidating(true);
    setError('');
    try {
      const result = await postJson('/api/validate', { api_key: apiKey, project_id: projectId });
      setConnection(result);
    } catch (err) {
      setConnection(null);
      setError(err.message || 'Could not validate the Nebius connection.');
    } finally {
      setValidating(false);
    }
  }

  function disconnect() {
    setConnection(null);
    setApiKey('');
    setProjectId('');
    setPdfFile(null);
    setPdfConsent(false);
    setCode('');
    setRun(null);
    setAgentStatus({});
    setError('');
  }

  async function runPrompt() {
    if (!connection || !prompt.trim() || (pdfFile && !pdfConsent)) return;
    setRunning(true);
    setRun(null);
    setCode('');
    setError('');
    setAgentStatus({ planner: 'active', coder: 'waiting', sandbox: 'waiting' });
    try {
      setAgentStatus({ planner: 'done', coder: 'active', sandbox: 'waiting' });
      const generated = await postForm('/api/generate', { prompt, api_key: apiKey, project_id: projectId, pdf: pdfFile });
      setCode(generated.code);
      setAgentStatus({ planner: 'done', coder: 'done', sandbox: 'active' });
      const result = await postForm('/api/run', {
        prompt,
        code: generated.code,
        api_key: apiKey,
        project_id: projectId,
        pdf: pdfFile,
      });
      setRun({ ...result, model: generated.model });
      setAgentStatus({ planner: 'done', coder: 'done', sandbox: 'done' });
    } catch (err) {
      setError(err.message || 'The prompt run could not be completed.');
      setAgentStatus((current) => ({ ...current, [current.coder === 'active' ? 'coder' : 'sandbox']: 'error' }));
    } finally {
      setRunning(false);
    }
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#"><span className="brand-mark">n</span><span>Nebius <b>Sandbox</b></span></a>
        <div className="top-meta"><span className="beta-pill">BETA</span><span className="divider" /><span className="crumb">Prompt to sandbox</span><a className="docs-link" href="https://docs.tokenfactory.nebius.com/sandboxes/overview" target="_blank" rel="noreferrer">Docs <ExternalLink size={14} /></a><button className="icon-button" aria-label="Help"><CircleHelp size={18} /></button></div>
      </header>

      <div className="content">
        <div className="page-heading"><div><div className="eyebrow"><span className="live-dot" /> SANDBOX PLAYGROUND</div><h1>From prompt to running code.</h1><p>Connect your Nebius project, describe a task, and watch the code run in isolation.</p></div><div className="connection"><span className={`connection-dot ${serviceStatus}`} />{serviceStatus === 'online' ? 'Demo server online' : serviceStatus === 'offline' ? 'Start the backend to connect' : 'Checking demo server'}</div></div>

        {!connection ? <section className="connect-card">
          <div className="connect-heading"><span className="connect-icon"><KeyRound size={18} /></span><div><h2>Connect your Nebius project</h2><p>Credentials are used for this browser session and are not saved.</p></div></div>
          <form onSubmit={validateConnection}>
            <label className="field-label" htmlFor="api-key">Nebius API key</label>
            <div className="secret-field"><input id="api-key" type={showKey ? 'text' : 'password'} autoComplete="off" value={apiKey} onChange={(event) => setApiKey(event.target.value)} placeholder="Paste your Token Factory API key" required /><button type="button" aria-label={showKey ? 'Hide API key' : 'Show API key'} onClick={() => setShowKey((value) => !value)}>{showKey ? <EyeOff size={16} /> : <Eye size={16} />}</button></div>
            <label className="field-label" htmlFor="project-id">Nebius project ID</label>
            <input className="regular-field" id="project-id" autoComplete="off" value={projectId} onChange={(event) => setProjectId(event.target.value)} placeholder="Paste the project ID" required />
            {error && <div className="inline-error"><X size={15} />{error}</div>}
            <div className="connect-actions"><a href="https://tokenfactory.nebius.com/project/api-keys" target="_blank" rel="noreferrer">Get an API key and project ID <ArrowUpRight size={13} /></a><button className="validate-button" type="submit" disabled={validating || !apiKey.trim() || !projectId.trim()}>{validating ? <LoaderCircle className="spin" size={15} /> : <ShieldCheck size={15} />}{validating ? 'Validating access…' : 'Validate project'}</button></div>
          </form>
        </section> : <section className="project-card">
          <div className="project-ok"><span><Check size={16} /></span><div><strong>Nebius project connected</strong><small>Sandbox access validated</small></div></div>
          <div className="project-details"><div><label>PROJECT ID</label><strong>{connection.project_id}</strong></div><div><label>ACCESS</label><strong>{connection.sandbox_access}</strong></div><div><label>IMAGES FOUND</label><strong>{connection.available_images}</strong></div></div>
          {connection.images?.length > 0 && <div className="image-tags"><span>Available images</span>{connection.images.map((image) => <code key={image.uuid}>{image.tag || image.uuid}</code>)}</div>}
          <button className="disconnect-button" onClick={disconnect}><RotateCcw size={13} /> Change credentials</button>
        </section>}

        {connection && <>
          <section className="workspace-card">
            <div className="workspace-top"><div className="workspace-title"><span className="workspace-icon"><Sparkles size={17} /></span><div><strong>Describe what you want to build</strong><small>Three agents will plan, write, and execute your code</small></div></div><div className="runtime-select"><span className="python-mark">Py</span> Python 3.12</div></div>
            <div className="chat-prompt"><textarea id="prompt" aria-label="Task prompt" value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder={pdfFile ? 'Ask a question about the PDF…' : 'Ask for a script, data transform, calculation, or small tool…'} rows="4" /><div className="pdf-upload-row"><label className="pdf-upload-button" htmlFor="pdf-upload"><FileText size={14} />{pdfFile ? 'Change PDF' : 'Attach PDF'}</label><input id="pdf-upload" type="file" accept=".pdf,application/pdf" onChange={(event) => { const file = event.target.files?.[0] || null; setPdfFile(file); setPdfConsent(false); if (file) setPrompt((current) => current === 'Print a friendly greeting and the current Python version.' ? 'Summarize this PDF and list its key facts.' : current); }} /><span>{pdfFile ? `${pdfFile.name} · ${(pdfFile.size / 1024 / 1024).toFixed(1)} MB` : 'PDF only · up to 10 MB'}</span>{pdfFile && <button className="remove-pdf" type="button" onClick={() => { setPdfFile(null); setPdfConsent(false); }}>Remove</button>}</div>{pdfFile && <label className="pdf-consent"><input type="checkbox" checked={pdfConsent} onChange={(event) => setPdfConsent(event.target.checked)} /> PDF text is sent to Token Factory for code generation, and the PDF is uploaded to the Nebius sandbox. I won’t upload sensitive data.</label>}<div className="chat-footer"><span>Generated code runs in an isolated sandbox.</span><button className="run-button" onClick={runPrompt} disabled={running || !prompt.trim() || (pdfFile && !pdfConsent)}>{running ? <LoaderCircle className="spin" size={16} /> : <Play size={15} fill="currentColor" />}{running ? 'Working…' : 'Run prompt'}</button></div></div>
          </section>

          <section className="agent-track" aria-label="Agent progress">{agents.map((agent, index) => { const state = agentStatus[agent.id] || 'waiting'; return <div className={`agent-step ${state}`} key={agent.id}><span className="agent-number">{state === 'done' ? <Check size={13} /> : state === 'active' ? <LoaderCircle className="spin" size={13} /> : index + 1}</span><div><strong>{agent.name}</strong><small>{state === 'active' ? agent.detail : state === 'done' ? 'Complete' : state === 'error' ? 'Needs attention' : agent.detail}</small></div></div>; })}</section>

          {(code || run || running || error) && <section className="result-section">
            <div className="result-heading"><div><h2>Execution</h2><p>{run ? 'Code and output from the latest sandbox run' : running ? 'Agents are working on your prompt' : 'Generated code and run details'}</p></div>{run && <div className="run-stats"><span className={run.exit_code === 0 ? 'success-chip' : 'failed-chip'}>{run.exit_code === 0 ? <Check size={13} /> : <X size={13} />}{run.exit_code === 0 ? 'Completed' : `Exit code ${run.exit_code}`}</span><span><Clock3 size={14} /> {(run.duration_ms / 1000).toFixed(1)}s</span></div>}</div>
            {error && <div className="error-result"><X size={16} /><div><strong>Run needs attention</strong><span>{error}</span></div></div>}
            {code && <div className="code-result"><div className="output-label"><Code2 size={14} /> GENERATED PYTHON <span>{run?.model || 'Nebius Token Factory'}</span></div><pre>{code}</pre></div>}
            {running && <div className="empty-result running-state"><LoaderCircle className="spin" size={22} /><strong>{code ? 'Executing in the sandbox' : 'Writing your script'}</strong><span>{code ? 'Only the generated Python code is sent to the sandbox.' : 'The code agent is turning your prompt into Python.'}</span></div>}
            {run && <div className="output-grid"><div className="output-panel"><div className="output-label"><TerminalSquare size={15} /> STDOUT</div><pre>{run.stdout || <span className="muted">No output</span>}</pre></div><div className="output-panel"><div className="output-label">STDERR</div><pre>{run.stderr || <span className="muted">No errors</span>}</pre></div></div>}
          </section>}
        </>}

        <footer><div><span className="lock-dot"><ShieldCheck size={14} /></span><span>API key stays in memory for this session and is never written to source files.</span></div><a href="https://docs.tokenfactory.nebius.com/sandboxes/start/set-up-access" target="_blank" rel="noreferrer">Connection setup guide <ArrowUpRight size={14} /></a></footer>
      </div>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);
