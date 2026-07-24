# Deploy guide — Company Docs Q&A

Target: **Vercel** (Next.js web) + **Railway** (API) + **Neon** (Postgres + pgvector)

## Architecture (production)

```text
Browser → Vercel (apps/web)
              ↓ NEXT_PUBLIC_API_URL
         Railway (services/api)
              ↓ DATABASE_URL
         Neon Postgres + pgvector
```

Uploads are stored on the API disk (ephemeral on Railway). Re-upload sample docs after a redeploy if needed.

---

## Step 0 — Accounts you need

1. [GitHub](https://github.com) account  
2. [Neon](https://neon.tech) (free Postgres + `vector`)  
3. [Railway](https://railway.app) (API host)  
4. [Vercel](https://vercel.com) (web host)  

Optional later: OpenAI billing → set `EMBEDDING_PROVIDER=openai` and `CHAT_PROVIDER=openai`.

---

## Step 1 — Put the project on GitHub

From your machine:

```bash
cd rag-company-docs
git init
git add .
git commit -m "Initial Company Docs Q&A (RAG) MVP"
```

Create a **public** repo on GitHub named `rag-company-docs`, then:

```bash
git remote add origin https://github.com/YOUR_USERNAME/rag-company-docs.git
git branch -M main
git push -u origin main
```

Never commit `.env` (already in `.gitignore`).

---

## Step 2 — Create Postgres with pgvector (Neon)

1. Neon → **New project**  
2. Copy the connection string (`DATABASE_URL`)  
3. Open Neon **SQL Editor** and run:

```sql
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
```

(Migrations will also try to create these.)

Keep this URL for Railway.

---

## Step 3 — Deploy API on Railway

1. Railway → **New Project** → **Deploy from GitHub** → select `rag-company-docs`  
2. Settings:
   - **Root Directory:** leave empty (repo root)  
   - **Build Command:** `npm install && npm run build --workspace=api`  
   - **Start Command:** `npm run start:prod --workspace=api`  
3. **Variables** (Railway → Variables):

| Name | Value |
| --- | --- |
| `DATABASE_URL` | Neon connection string |
| `PORT` | `4000` (or leave unset; Railway injects `PORT`) |
| `NODE_ENV` | `production` |
| `JWT_SECRET` | long random string |
| `CORS_ORIGIN` | your Vercel URL (add after Step 4; use `*` temporarily only for first boot) |
| `UPLOAD_DIR` | `/tmp/uploads` |
| `EMBEDDING_PROVIDER` | `local` (or `openai` if billed) |
| `CHAT_PROVIDER` | `local` (or `openai`) |
| `OPENAI_API_KEY` | your key (needed only for openai mode) |
| `OPENAI_EMBEDDING_MODEL` | `text-embedding-3-small` |
| `OPENAI_CHAT_MODEL` | `gpt-4o-mini` |

4. Deploy → open the public URL, e.g. `https://xxx.up.railway.app`  
5. Smoke test:

```bash
curl https://YOUR-API.up.railway.app/health
```

Expect: `{"ok":true,"service":"rag-company-docs-api"}`

Migrations run automatically on start (`start:prod`).

Demo user from migration:
- Email: `demo@company.com`
- Password: `demo1234`

---

## Step 4 — Deploy web on Vercel

1. Vercel → **Add New Project** → import `rag-company-docs`  
2. Configure:
   - **Root Directory:** `apps/web`  
   - Framework: Next.js (auto)  
3. Environment variable:

| Name | Value |
| --- | --- |
| `NEXT_PUBLIC_API_URL` | `https://YOUR-API.up.railway.app` (no trailing slash) |

4. Deploy → copy the Vercel URL, e.g. `https://rag-company-docs.vercel.app`

5. Go back to Railway → set:

```text
CORS_ORIGIN=https://rag-company-docs.vercel.app
```

Redeploy API (or restart) so CORS picks it up.

---

## Step 5 — Production smoke test

1. Open the Vercel URL  
2. Login: `demo@company.com` / `demo1234`  
3. Upload `handbook.md` from sample docs  
4. Chat: *How many days of annual leave do we get?*  
5. Confirm answer + citations  

API check:

```bash
TOKEN=$(curl -s -X POST https://YOUR-API.up.railway.app/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"demo@company.com","password":"demo1234"}' | python3 -c 'import sys,json; print(json.load(sys.stdin)["token"])')

curl -s -X POST https://YOUR-API.up.railway.app/chat \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"question":"How many days of annual leave do we get?"}'
```

---

## Common issues

| Problem | Fix |
| --- | --- |
| CORS errors in browser | `CORS_ORIGIN` must exactly match Vercel URL (https, no trailing slash) |
| `vector` extension missing | Run `CREATE EXTENSION vector;` in Neon |
| Chat/upload fails after Railway redeploy | Uploads are ephemeral — re-upload docs |
| OpenAI 429 | Keep `EMBEDDING_PROVIDER=local` and `CHAT_PROVIDER=local` |
| Vercel can’t reach API | Confirm Railway URL is public + `NEXT_PUBLIC_API_URL` set, then redeploy web |

---

## Done when

- [ ] Public GitHub repo  
- [ ] Live web URL  
- [ ] Live API `/health`  
- [ ] Login → upload → ask → citations works on production  
