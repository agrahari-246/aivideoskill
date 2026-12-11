const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const WebSocket = require('ws');
const express = require('express');
const multer = require('multer');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

const PORT = process.env.PORT || 3000;
const PROJECTS_DIR = path.join(__dirname, 'projects');
const KIT_DIR = path.join(__dirname, 'cartoon-audio-short', 'kit');
const ENGINE_DIR = path.join(KIT_DIR, 'engine');

// Detect Git bash on Windows
const GIT_BASH = process.platform === 'win32'
  ? 'C:\\Program Files\\Git\\usr\\bin\\bash.exe'
  : 'bash';

fs.mkdirSync(PROJECTS_DIR, { recursive: true });

// WebSocket clients
const clients = new Set();

function broadcast(msg) {
  const data = JSON.stringify(msg);
  clients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(data);
    }
  });
}

function log(msg, level = 'info') {
  console.log(`[${new Date().toISOString()}] ${msg}`);
  broadcast({ type: 'log', msg, level, ts: new Date().toISOString() });
}

// ---- Middleware ----
app.use(express.static(__dirname));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// ---- File upload ----
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const projectId = req.body.projectId || 'default';
    const dir = path.join(PROJECTS_DIR, projectId);
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    cb(null, file.originalname);
  }
});

const upload = multer({ storage, limits: { fileSize: 100 * 1024 * 1024 } });

app.post('/upload', upload.fields([
  { name: 'script', maxCount: 1 },
  { name: 'voice', maxCount: 1 }
]), (req, res) => {
  const projectId = req.body.projectId || 'default';
  const projectDir = path.join(PROJECTS_DIR, projectId);
  const files = {};
  if (req.files.script) files.script = req.files.script[0].path;
  if (req.files.voice) files.voice = req.files.voice[0].path;

  log(`Files uploaded for project "${projectId}": ${Object.keys(files).join(', ')}`);
  res.json({ projectId, files, projectDir });
});

// ---- Start pipeline ----
app.post('/start', (req, res) => {
  const { projectId } = req.body;
  if (!projectId) {
    return res.status(400).json({ error: 'projectId required' });
  }
  const projectDir = path.join(PROJECTS_DIR, projectId);
  if (!fs.existsSync(projectDir)) {
    return res.status(400).json({ error: 'Project not found. Upload files first.' });
  }
  runPipeline(projectDir, projectId);
  res.json({ status: 'started', projectId });
});

// ---- Download ----
app.get('/download/:projectId', (req, res) => {
  const { projectId } = req.params;
  const videoPath = path.join(PROJECTS_DIR, projectId, 'out', `${projectId}.mp4`);
  if (!fs.existsSync(videoPath)) {
    return res.status(404).json({ error: 'Video not found yet' });
  }
  res.download(videoPath, `${projectId}.mp4`);
});

// ---- Status ----
app.get('/status/:projectId', (req, res) => {
  const { projectId } = req.params;
  const projectDir = path.join(PROJECTS_DIR, projectId);
  const videoPath = path.join(projectDir, 'out', `${projectId}.mp4`);
  res.json({
    projectId,
    exists: fs.existsSync(projectDir),
    videoReady: fs.existsSync(videoPath),
    videoUrl: fs.existsSync(videoPath) ? `/download/${projectId}` : null
  });
});

// ---- Pipeline runner ----
function runPipeline(projectDir, projectId) {
  const steps = ['timing', 'audio', 'mix', 'render', 'finish'];
  let currentStep = 0;

  function runStep(name, cmd, args, opts = {}) {
    return new Promise((resolve, reject) => {
      currentStep++;
      const progress = currentStep / steps.length;
      broadcast({ type: 'step', step: name, status: 'active', progress });
      log(`[${name}] Starting...`);

      const proc = spawn(cmd, args, {
        cwd: projectDir,
        windowsHide: false,
        ...opts
      });

      let stdout = '';
      let stderr = '';

      proc.stdout.on('data', (data) => {
        const text = data.toString();
        stdout += text;
        text.split('\n').forEach(line => {
          if (line.trim()) log(`[${name}] ${line.trim()}`);
        });
      });

      proc.stderr.on('data', (data) => {
        const text = data.toString();
        stderr += text;
        text.split('\n').forEach(line => {
          if (line.trim()) log(`[${name}] ${line.trim()}`, 'warn');
        });
      });

      proc.on('close', (code) => {
        if (code === 0) {
          log(`[${name}] Complete`);
          broadcast({ type: 'step', step: name, status: 'done', progress });
          resolve(stdout);
        } else {
          const errMsg = `[${name}] Failed with exit code ${code}`;
          log(errMsg, 'error');
          if (stderr.trim()) log(`[${name}] stderr: ${stderr.trim()}`, 'error');
          broadcast({ type: 'step', step: name, status: 'error', progress });
          reject(new Error(errMsg));
        }
      });
    });
  }

  (async () => {
    try {
      // Step 1: timing.py
      log('=== Step 1: Timing alignment ===');
      const timingOut = await runStep('timing', 'python', [
        path.join(ENGINE_DIR, 'timing.py'),
        'voice.wav', 'script.txt', '--out', 'work'
      ]);

      // Parse frame count from timing output
      const frameMatch = timingOut.match(/frames (\d+)/);
      const totalFrames = frameMatch ? parseInt(frameMatch[1], 10) : 1820;
      log(`Total frames: ${totalFrames}`);

      // Step 2: audio.py
      log('=== Step 2: Audio stems ===');
      await runStep('audio', 'python', [
        path.join(ENGINE_DIR, 'audio', 'audio.py'),
        'voice.wav', 'audio'
      ]);

      // Step 3: mix.py
      log('=== Step 3: Audio mix ===');
      await runStep('mix', 'python', [
        path.join(ENGINE_DIR, 'audio', 'mix.py'),
        'voice.wav', 'audio/music.wav', 'audio/sfx.wav', 'audio/mix.wav'
      ]);

      // Step 4: render.mjs (long running)
      log('=== Step 4: Frame render ===');
      const frameSpec = `0-${totalFrames - 1}`;
      await runStep('render', 'node', [
        path.join(ENGINE_DIR, 'render.mjs'),
        'frames', frameSpec
      ], { timeout: 7200000 }); // 2 hours max

      // Step 5: finish.sh
      log('=== Step 5: Encode + finish ===');
      await runStep('finish', GIT_BASH, [
        '-lc', `bash finish.sh "${projectId}"`
      ]);

      broadcast({ type: 'complete', projectId, videoUrl: `/download/${projectId}` });
      log('Pipeline complete! Video ready for download.');
    } catch (err) {
      log(`Pipeline failed: ${err.message}`, 'error');
      broadcast({ type: 'error', message: err.message });
    }
  })();
}

// ---- WebSocket ----
wss.on('connection', (ws) => {
  clients.add(ws);
  ws.on('close', () => clients.delete(ws));
  ws.on('error', () => clients.delete(ws));
  // Send initial state
  ws.send(JSON.stringify({ type: 'connected' }));
});

server.listen(PORT, () => {
  console.log(`Cartoon Audio Short server running on http://localhost:${PORT}`);
  console.log(`Open http://localhost:${PORT}/frontend.html`);
});
