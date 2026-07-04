// server.js
// Backend API for Karne Alekhya's portfolio — handles the contact form.
//
// What it does:
//   POST /api/contact   -> validates the message, emails it to you (if email
//                          is configured), and always keeps a local backup
//                          copy in data/messages.json as a fallback.
//   GET  /api/messages  -> lets YOU read the backup copy (protected by a
//                          secret token so strangers can't read it).
//   GET  /api/health    -> simple uptime check, useful for Render/UptimeRobot.

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const nodemailer = require('nodemailer');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 4000;
const DATA_DIR = path.join(__dirname, 'data');
const MESSAGES_FILE = path.join(DATA_DIR, 'messages.json');

// ---------- setup ----------
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(MESSAGES_FILE)) fs.writeFileSync(MESSAGES_FILE, '[]');

app.use(helmet());
app.use(express.json({ limit: '10kb' }));

// Only allow your deployed frontend(s) to call this API.
// Set ALLOWED_ORIGINS in your environment as a comma-separated list, e.g.
// "https://alekhya-portfolio.vercel.app,http://localhost:5500"
const allowedOrigins = (process.env.ALLOWED_ORIGINS || '*')
  .split(',')
  .map((o) => o.trim());

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
  })
);

// Stop spam: 5 submissions per 15 minutes per IP address.
const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { ok: false, error: 'Too many messages sent. Please try again later.' },
});

// ---------- mailer (optional — only activates if credentials are set) ----------
let transporter = null;
if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
  transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS, // use a 16-character Gmail App Password, not your normal password
    },
  });
}

// ---------- helpers ----------
function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function saveMessageLocally(entry) {
  try {
    const existing = JSON.parse(fs.readFileSync(MESSAGES_FILE, 'utf-8'));
    existing.unshift(entry);
    fs.writeFileSync(MESSAGES_FILE, JSON.stringify(existing.slice(0, 500), null, 2));
  } catch (err) {
    console.error('Could not save message locally:', err.message);
  }
}

// ---------- routes ----------
app.get('/api/health', (req, res) => {
  res.json({ ok: true, status: 'awake', time: new Date().toISOString() });
});

app.post('/api/contact', contactLimiter, async (req, res) => {
  const { name, email, message, honeypot } = req.body || {};

  // Simple honeypot field — real visitors never fill this in; bots often do.
  if (honeypot) {
    return res.status(200).json({ ok: true }); // pretend success, drop silently
  }

  if (!name || !email || !message) {
    return res.status(400).json({ ok: false, error: 'Name, email, and message are all required.' });
  }
  if (!isValidEmail(email)) {
    return res.status(400).json({ ok: false, error: 'That email address doesn\'t look valid.' });
  }
  if (String(message).length > 3000) {
    return res.status(400).json({ ok: false, error: 'Message is too long (max 3000 characters).' });
  }

  const entry = {
    name: String(name).slice(0, 200),
    email: String(email).slice(0, 200),
    message: String(message).slice(0, 3000),
    receivedAt: new Date().toISOString(),
    ip: req.ip,
  };

  // Always keep a local backup, even if email sending works.
  saveMessageLocally(entry);

  if (transporter) {
    try {
      await transporter.sendMail({
        from: `"Portfolio Contact Form" <${process.env.EMAIL_USER}>`,
        to: process.env.TO_EMAIL || process.env.EMAIL_USER,
        replyTo: entry.email,
        subject: `New portfolio message from ${entry.name}`,
        text: `From: ${entry.name} <${entry.email}>\n\n${entry.message}`,
        html: `<p><strong>From:</strong> ${entry.name} &lt;${entry.email}&gt;</p><p>${entry.message.replace(/\n/g, '<br>')}</p>`,
      });
      return res.json({ ok: true, delivered: 'email' });
    } catch (err) {
      console.error('Email send failed, message was still saved locally:', err.message);
      return res.json({ ok: true, delivered: 'backup-only' });
    }
  }

  // No email configured yet — message is safely stored, still a success for the visitor.
  return res.json({ ok: true, delivered: 'backup-only' });
});

// Read stored messages — protected with a secret token so only you can view them.
// Call as: GET /api/messages?token=YOUR_ADMIN_TOKEN
app.get('/api/messages', (req, res) => {
  const token = req.query.token || req.headers['x-admin-token'];
  if (!process.env.ADMIN_TOKEN || token !== process.env.ADMIN_TOKEN) {
    return res.status(401).json({ ok: false, error: 'Unauthorized.' });
  }
  const messages = JSON.parse(fs.readFileSync(MESSAGES_FILE, 'utf-8'));
  res.json({ ok: true, count: messages.length, messages });
});

app.use((req, res) => {
  res.status(404).json({ ok: false, error: 'Not found.' });
});

app.listen(PORT, () => {
  console.log(`Portfolio backend running on port ${PORT}`);
  console.log(transporter ? 'Email delivery: ENABLED' : 'Email delivery: disabled (messages saved locally only)');
});
