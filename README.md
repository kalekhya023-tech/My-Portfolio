# Portfolio backend — deploy to Render

This is a tiny Express API with one real job: receive messages from the
contact form on your portfolio and get them to you (by email if you set
that up, and always as a local backup copy either way).

## Endpoints

| Method | Path            | What it does                                   |
|--------|-----------------|-------------------------------------------------|
| GET    | `/api/health`   | Returns `{ ok: true }` — used to check it's alive |
| POST   | `/api/contact`  | Accepts `{ name, email, message }`, sends/saves it |
| GET    | `/api/messages` | Reads saved messages — needs `?token=` your admin token |

## 1. Push this folder to GitHub

Create a new GitHub repo (e.g. `alekhya-portfolio-backend`) and push just
the contents of this `backend/` folder to it — `server.js`, `package.json`,
`.gitignore`, this README. Don't commit `.env` or `node_modules/`.

```
cd backend
git init
git add .
git commit -m "Portfolio contact API"
git branch -M main
git remote add origin https://github.com/kalekhya023-tech/alekhya-portfolio-backend.git
git push -u origin main
```

## 2. Deploy on Render

1. Go to [render.com](https://render.com) and sign in with GitHub.
2. **New +** → **Web Service** → pick your `alekhya-portfolio-backend` repo.
3. Settings:
   - **Runtime:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance Type:** Free is fine to start.
4. Under **Environment**, add these variables (values from `.env.example`):
   - `ALLOWED_ORIGINS` → your Vercel URL once you have it, e.g.
     `https://alekhya-portfolio.vercel.app` (you can update this later —
     use `*` at first to get things working, then lock it down)
   - `EMAIL_USER` → `kalekhya023@gmail.com`
   - `EMAIL_PASS` → a **Gmail App Password** (see step 3 below) — leave
     blank if you don't want email delivery yet; messages still get saved.
   - `TO_EMAIL` → `kalekhya023@gmail.com`
   - `ADMIN_TOKEN` → make up a long random string, e.g. `alekhya-admin-8f2k1`
5. Click **Create Web Service**. Render will build and give you a URL like
   `https://alekhya-portfolio-backend.onrender.com`.

Note: Render's free tier spins the service down after inactivity, so the
first request after a quiet period can take ~30–50 seconds to wake up.
That's normal — it does not mean it's broken.

## 3. (Optional) Turn on email delivery via Gmail

1. On your Google Account, turn on **2-Step Verification** if it isn't already.
2. Go to **Google Account → Security → App Passwords**.
3. Create one for "Mail" / "Other", name it anything (e.g. "Portfolio backend").
4. Google gives you a 16-character password — copy it into Render's
   `EMAIL_PASS` environment variable exactly as shown (no spaces).
5. Redeploy. New contact-form messages will now land in your inbox, with
   "reply-to" set to whoever wrote in, so you can just hit reply.

Without this step, the form still works — messages are stored on the
server and you can read them at `/api/messages?token=YOUR_ADMIN_TOKEN`.
Just know Render's free-tier disk is temporary, so that backup can be
wiped on redeploy — email delivery is the reliable path.

## 4. Point the frontend at your backend

In `index.html`, find this line near the top of the `<script>` block:

```js
const API_BASE_URL = 'https://YOUR-BACKEND-URL.onrender.com';
```

Replace it with your real Render URL, then redeploy the frontend (see
the frontend README / DEPLOY.md).

## Testing locally before you deploy

```
cd backend
cp .env.example .env      # fill in real values, or leave EMAIL_PASS blank
npm install
npm start
```

Then in another terminal:

```
curl http://localhost:4000/api/health
curl -X POST http://localhost:4000/api/contact \
  -H "Content-Type: application/json" \
  -d '{"name":"Test","email":"test@example.com","message":"hello"}'
```
