import React, { useMemo, useState } from 'react'

const cSample = `#include <stdio.h>
int main() {
    char buf[256];
    // Read from stdin (optional)
    if (fgets(buf, sizeof(buf), stdin)) {
        printf("stdin: %s", buf);
    }
    printf("Hello from C!\n");
    return 0;
}
`;

export default function App() {
  const [code, setCode] = useState(cSample)
  const [stdin, setStdin] = useState('')
  const [running, setRunning] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')

  const canRun = useMemo(() => code.trim().length > 0 && !running, [code, running])

  async function run() {
    setRunning(true)
    setError('')
    setResult(null)
    try {
      const res = await fetch('http://localhost:3000/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language: 'c', code, stdin }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`)
      setResult(data)
    } catch (e) {
      setError(String(e.message || e))
    } finally {
      setRunning(false)
    }
  }

  return (
    <div className="container">
      <h1 style={{margin: '0 0 8px'}}>Dsarium Code Runner</h1>
      <p className="muted" style={{marginTop: 0}}>C-only. Frontend on 5173, talking to backend at http://localhost:3000</p>

      <div className="card" style={{marginBottom: 16}}>
        <div className="row" style={{alignItems: 'center', gap: 12, flexWrap: 'wrap'}}>
          <button onClick={run} disabled={!canRun}>
            {running ? 'Running…' : 'Run C'}
          </button>
        </div>
      </div>

      <div className="split">
        <div className="card">
          <div className="title">C Editor</div>
          <textarea value={code} onChange={(e) => setCode(e.target.value)} spellCheck={false} />
        </div>
        <div className="card">
          <div className="title">Stdin (optional)</div>
          <textarea value={stdin} onChange={(e) => setStdin(e.target.value)} spellCheck={false} placeholder="Provide input that your program reads from stdin" />
        </div>
      </div>

      <div className="split" style={{marginTop: 16}}>
        <div className="card">
          <div className="title">Stdout</div>
          <pre>{result?.stdout || ''}</pre>
        </div>
        <div className="card">
          <div className="title">Stderr</div>
          <pre>{result?.stderr || ''}</pre>
        </div>
      </div>

      <div className="row" style={{marginTop: 16}}>
        <div className="card" style={{flex: 1}}>
          <div className="title">Meta</div>
          <pre className="muted">{JSON.stringify({ status: result?.status, time: result?.time, memory: result?.memory, language: result?.language }, null, 2)}</pre>
        </div>
      </div>

      {error && (
        <div className="card" style={{marginTop: 16, borderColor: '#7f1d1d', background: '#1f2937'}}>
          <div className="title">Error</div>
          <pre style={{color: '#fecaca'}}>{error}</pre>
        </div>
      )}
    </div>
  )
}
