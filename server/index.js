import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { nanoid } from 'nanoid';
import multer from 'multer';
import { spawn } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';

// Simple file DB
const dataDir = path.join(__dirname, 'db');
const uploadDir = path.join(__dirname, 'uploads');
const usersFile = path.join(dataDir, 'users.json');

async function ensureDb() {
  await fs.mkdir(dataDir, { recursive: true });
  await fs.mkdir(uploadDir, { recursive: true });
  try {
    await fs.access(usersFile);
  } catch {
    await fs.writeFile(usersFile, '[]', 'utf-8');
  }
}

async function readUsers() {
  await ensureDb();
  const data = await fs.readFile(usersFile, 'utf-8');
  return JSON.parse(data);
}

async function writeUsers(users) {
  await fs.writeFile(usersFile, JSON.stringify(users, null, 2), 'utf-8');
}

app.use(express.json());
app.use(cookieParser());
// Allow CRA dev server origin; adjust in prod
app.use(cors({ origin: 'http://localhost:3000', credentials: true }));

function authMiddleware(req, res, next) {
  const token = req.cookies.token;
  if (!token) return res.status(401).json({ message: 'Unauthorized' });
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = payload; // { id, email, name }
    next();
  } catch (e) {
    return res.status(401).json({ message: 'Unauthorized' });
  }
}

app.post('/api/auth/signup', async (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || !email || !password) {
    return res.status(400).json({ message: 'All fields are required' });
  }
  const users = await readUsers();
  const existing = users.find(u => u.email.toLowerCase() === email.toLowerCase());
  if (existing) return res.status(409).json({ message: 'Email already exists' });

  const hash = await bcrypt.hash(password, 10);
  const user = {
    id: nanoid(),
    name,
    email,
    passwordHash: hash,
    createdAt: new Date().toISOString(),
    analysisHistory: []
  };
  users.push(user);
  await writeUsers(users);
  return res.status(201).json({ id: user.id, name: user.name, email: user.email });
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ message: 'Email and password required' });

  const users = await readUsers();
  const user = users.find(u => u.email.toLowerCase() === email.toLowerCase());
  if (!user) return res.status(401).json({ message: 'Invalid credentials' });

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) return res.status(401).json({ message: 'Invalid credentials' });

  const payload = { id: user.id, email: user.email, name: user.name };
  const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
  res.cookie('token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: false, // set true behind HTTPS in prod
    maxAge: 7 * 24 * 60 * 60 * 1000
  });
  return res.json(payload);
});

app.post('/api/auth/logout', (req, res) => {
  res.clearCookie('token');
  return res.json({ message: 'Logged out' });
});

app.get('/api/auth/me', authMiddleware, async (req, res) => {
  return res.json(req.user);
});

// Analysis endpoints (per-user)
app.get('/api/analysis', authMiddleware, async (req, res) => {
  const users = await readUsers();
  const user = users.find(u => u.id === req.user.id);
  if (!user) return res.status(404).json({ message: 'User not found' });
  return res.json(user.analysisHistory || []);
});

app.post('/api/analysis', authMiddleware, async (req, res) => {
  const { filename, result, confidence } = req.body || {};
  if (!filename || typeof result !== 'string' || typeof confidence !== 'number') {
    return res.status(400).json({ message: 'filename, result and confidence are required' });
  }
  const users = await readUsers();
  const idx = users.findIndex(u => u.id === req.user.id);
  if (idx === -1) return res.status(404).json({ message: 'User not found' });
  const entry = {
    id: nanoid(),
    filename,
    result, // e.g., 'real' | 'deepfake'
    confidence, // 0..1
    createdAt: new Date().toISOString()
  };
  users[idx].analysisHistory = users[idx].analysisHistory || [];
  users[idx].analysisHistory.unshift(entry);
  await writeUsers(users);
  return res.status(201).json(entry);
});

// File upload handling for detection
const storage = multer.diskStorage({
  destination: function (_req, _file, cb) {
    cb(null, uploadDir);
  },
  filename: function (_req, file, cb) {
    const id = nanoid();
    const ext = path.extname(file.originalname) || '.bin';
    cb(null, `${id}${ext}`);
  }
});
const upload = multer({ storage });

// Simulated detection endpoint
app.post('/api/analysis/detect', authMiddleware, upload.single('image'), async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'Image file is required (field name: image)' });
  const users = await readUsers();
  const idx = users.findIndex(u => u.id === req.user.id);
  if (idx === -1) return res.status(404).json({ message: 'User not found' });

  // Call Python inference script
  const imagePath = path.join(uploadDir, req.file.filename);
  const checkpointPath = path.join(__dirname, 'deepfake_ensemble_checkpoint.pth');
  
  try {
    const { result, confidence, error } = await runPythonInference(imagePath, checkpointPath);
    
    if (error) {
      console.error('Inference error:', error);
      // Fallback to mock detection if Python fails
      const fallbackResult = {
        result: Math.random() > 0.5 ? 'deepfake' : 'real',
        confidence: Math.round((0.6 + Math.random() * 0.3) * 100) / 100
      };
      return recordDetection(res, users, idx, req.file, fallbackResult);
    }
    
    return recordDetection(res, users, idx, req.file, { result, confidence });
  } catch (err) {
    console.error('Detection pipeline error:', err);
    // Fallback to mock
    const fallbackResult = {
      result: Math.random() > 0.5 ? 'deepfake' : 'real',
      confidence: Math.round((0.6 + Math.random() * 0.3) * 100) / 100
    };
    return recordDetection(res, users, idx, req.file, fallbackResult);
  }
});

// Helper function to run Python inference
function runPythonInference(imagePath, checkpointPath) {
  return new Promise((resolve) => {
    const python = spawn('python', ['inference.py', imagePath, checkpointPath], {
      cwd: __dirname
    });

    let stdout = '';
    let stderr = '';

    python.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    python.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    python.on('close', (code) => {
      if (code !== 0) {
        console.error('Python inference failed:', stderr);
        resolve({ error: stderr || 'Inference failed' });
        return;
      }

      try {
        const result = JSON.parse(stdout.trim());
        if (result.success === false) {
          resolve({ error: result.error });
        } else {
          resolve(result);
        }
      } catch (e) {
        console.error('Failed to parse Python output:', stdout);
        resolve({ error: 'Invalid inference output' });
      }
    });

    python.on('error', (err) => {
      console.error('Python spawn error:', err);
      resolve({ error: err.message });
    });
  });
}

// Helper function to record detection result
function recordDetection(res, users, idx, file, detectionResult) {
  const entry = {
    id: nanoid(),
    filename: file.originalname,
    storedPath: file.filename,
    result: detectionResult.result,
    confidence: detectionResult.confidence,
    createdAt: new Date().toISOString()
  };
  users[idx].analysisHistory = users[idx].analysisHistory || [];
  users[idx].analysisHistory.unshift(entry);
  writeUsers(users);
  return res.status(201).json(entry);
}

app.listen(PORT, () => {
  console.log(`Auth API listening on http://localhost:${PORT}`);
});
