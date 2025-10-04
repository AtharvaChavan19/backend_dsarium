const express = require('express');
  const { spawn } = require('child_process');
  const fs = require('fs');
  const os = require('os');
  const path = require('path');

  const app = express();
  const port = 3000;

  // Basic JSON parsing
  app.use(express.json({ limit: '1mb' }));

  // Minimal CORS for Vite dev server on 5173
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin === 'http://localhost:5173' || origin === 'http://127.0.0.1:5173') {
      res.header('Access-Control-Allow-Origin', origin);
      res.header('Vary', 'Origin');
    }
    res.header('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });

  // Health check / default route
  app.get('/', (req, res) => {
    res.send('Hello Express!');
  });

  // Judge0 configuration (public CE instance by default). You can override via env.
  const JUDGE0_URL = process.env.JUDGE0_URL || 'https://ce.judge0.com';
  const JUDGE0_USE_BASE64 = true;
  // If you use RapidAPI Judge0, set these env vars:
  // JUDGE0_HOST, JUDGE0_KEY and we will add the headers below automatically.
  const JUDGE0_RAPID_HOST = process.env.JUDGE0_HOST; // e.g. judge0-ce.p.rapidapi.com
  const JUDGE0_RAPID_KEY = process.env.JUDGE0_KEY;  // your RapidAPI key

  function b64e(s) { return Buffer.from(String(s), 'utf8').toString('base64'); }
  function b64d(s) { try { return Buffer.from(String(s || ''), 'base64').toString('utf8'); } catch { return ''; } }

  async function submitToJudge0C(code, stdin) {
    const params = new URLSearchParams({
      base64_encoded: String(JUDGE0_USE_BASE64),
      wait: 'true',
    });
    const url = `${JUDGE0_URL.replace(/\/$/, '')}/submissions?${params.toString()}`;

    // C only. Note: language_id may vary by Judge0 version; 50 is common for C (GCC).
    const payload = {
      language_id: 50,
      source_code: JUDGE0_USE_BASE64 ? b64e(code) : code,
      stdin: JUDGE0_USE_BASE64 ? b64e(stdin || '') : (stdin || ''),
    };

    const headers = { 'Content-Type': 'application/json' };
    if (JUDGE0_RAPID_HOST && JUDGE0_RAPID_KEY) {
      headers['X-RapidAPI-Host'] = JUDGE0_RAPID_HOST;
      headers['X-RapidAPI-Key'] = JUDGE0_RAPID_KEY;
    }

    const resp = await fetch(url, { method: 'POST', headers, body: JSON.stringify(payload) });
    if (!resp.ok) {
      const text = await resp.text().catch(() => '');
      throw new Error(`Judge0 error ${resp.status}: ${text}`);
    }
    const data = await resp.json();

    // Decode outputs if base64 encoded
    const stdout = JUDGE0_USE_BASE64 ? b64d(data.stdout) : (data.stdout || '');
    const stderr = JUDGE0_USE_BASE64 ? b64d(data.stderr) : (data.stderr || '');
    const compile_output = JUDGE0_USE_BASE64 ? b64d(data.compile_output) : (data.compile_output || '');
    return {
      stdout,
      stderr,
      compile_output,
      status: data.status?.description || 'Unknown',
      time: data.time,
      memory: data.memory,
    };
  }

  app.post('/run', async (req, res) => {
    const { language, code, stdin } = req.body || {};
    if (!code) {
      return res.status(400).json({ error: 'Missing required field: code' });
    }
    const lang = String(language || '').toLowerCase();
    if (lang !== 'c') {
      return res.status(400).json({ error: "Only 'c' is allowed. Provide body with { language: 'c', code, stdin? }" });
    }
    try {
      const r = await submitToJudge0C(String(code), String(stdin || ''));
      res.json({
        language: 'c',
        stdout: r.stdout,
        stderr: r.stderr || r.compile_output || '',
        status: r.status,
        time: r.time,
        memory: r.memory,
      });
    } catch (e) {
      res.status(500).json({ error: 'Execution failed', details: String(e) });
    }
  });

  app.listen(port, () => {
    console.log(`Server running at http://localhost:${port}`);
  });
