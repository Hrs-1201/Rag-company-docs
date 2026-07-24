# Company Docs Q&A (RAG)

Internal knowledge assistant: **upload company docs → ingest → ask questions → grounded answers with citations**.

Built as a Europe-interview showcase (full-stack + AI).  
Stack: **Next.js**, **Node.js + TypeScript**, **PostgreSQL + pgvector**, embeddings + chat LLM.

---

## Features (MVP)

- Demo login / JWT auth
- Upload PDF, Markdown, TXT
- Ingest pipeline: extract → chunk → embed → store
- Chat with grounded answers
- Citations (filename + snippet)
- Loading / error states
- Sample company docs for demos

---

## Architecture

```text
User → Next.js UI → RAG API → PostgreSQL + pgvector
                      ↓
               Embeddings + Chat LLM
```

| Flow | What happens |
| --- | --- |
| **Ingest** | Upload file → extract text → chunk → embed → save in `chunks` |
| **Ask** | Embed question → similarity search → generate grounded answer → return citations |

Details: [docs/architecture.md](./docs/architecture.md)  
Deploy: [docs/DEPLOY.md](./docs/DEPLOY.md)

---

## Monorepo layout

```text
rag-company-docs/
├── apps/web/                 # Next.js UI (login, docs, chat)
├── services/api/             # Express RAG API
│   └── src/rag/              # ingest / retrieve / generate
├── db/
│   ├── migrations/           # SQL schema + demo user
│   └── seed/sample-docs/     # handbook, FAQ, policy, sample PDF
├── docs/
│   ├── architecture.md
│   └── DEPLOY.md
├── docker-compose.yml        # Postgres + pgvector (local)
├── .env.example
└── README.md
```

---

## Quick start (local)

### Requirements

- Node.js 20+
- Docker (for Postgres + pgvector)

### 1. Clone & env

```bash
cp .env.example .env
```

Set at least:

| Variable | Notes |
| --- | --- |
| `DATABASE_URL` | Default works with docker-compose (port **55432**) |
| `JWT_SECRET` | Any long random string |
| `EMBEDDING_PROVIDER` | `local` (offline) or `openai` |
| `CHAT_PROVIDER` | `local` or `openai` |
| `OPENAI_API_KEY` | Required only for `openai` mode |
| `NEXT_PUBLIC_API_URL` | `http://localhost:4000` (also set in `apps/web/.env.local`) |

### 2. Database

```bash
npm run db:up
npm install
npm run db:migrate
npm run db:seed
```

Demo user:

- **Email:** `demo@company.com`
- **Password:** `demo1234`

### 3. Run

```bash
npm run dev:api    # http://localhost:4000
npm run dev:web    # http://localhost:3000
```

Open http://localhost:3000 → Login → Documents → Chat.

---

## Demo script (≈2 minutes)

1. Login with `demo@company.com` / `demo1234`
2. Upload `db/seed/sample-docs/handbook.md`
3. Ask: **How many days of annual leave do full-time employees get?**  
   → Expect **25 days** + citation to `handbook.md`
4. Ask: **Is MFA required for email and VPN?**  
   → Expect yes + citation to `policy.txt` (upload policy first if needed)
5. Ask: **What is the CEO salary?**  
   → Expect “couldn’t find that…” (no invented policy)

---

## API overview

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/health` | No | Health check |
| `POST` | `/auth/signup` | No | Create account |
| `POST` | `/auth/login` | No | Login → JWT |
| `GET` | `/auth/me` | Yes | Current user |
| `GET` | `/documents` | Yes | List documents |
| `POST` | `/documents` | Yes | Upload + ingest (`multipart`: `file`) |
| `POST` | `/chat` | Yes | `{ question, sessionId? }` → `{ answer, citations, sessionId }` |

Example:

```bash
TOKEN=$(curl -s -X POST http://localhost:4000/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"demo@company.com","password":"demo1234"}' \
  | python3 -c 'import sys,json; print(json.load(sys.stdin)["token"])')

curl -s -X POST http://localhost:4000/chat \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"question":"How many days of annual leave do we get?"}'
```

---

## Database

Tables: `users`, `documents`, `chunks` (vector **1536**), `chat_sessions`, `messages` (citations JSONB).

SQL smoke checks:

```sql
SELECT status, chunk_count, filename FROM documents ORDER BY created_at DESC LIMIT 5;
SELECT document_id, COUNT(*) FROM chunks GROUP BY document_id;
SELECT role, left(content, 80), citations FROM messages ORDER BY created_at DESC LIMIT 10;
```

---

## Sample docs

| File | Contents |
| --- | --- |
| `db/seed/sample-docs/handbook.md` | Leave, hours, sick leave |
| `db/seed/sample-docs/faq.md` | Password reset, expenses, benefits |
| `db/seed/sample-docs/policy.txt` | MFA, security incidents |
| `db/seed/sample-docs/travel-policy.pdf` | Sample travel/hotel policy PDF |

---

## Deploy

Production guide: **[docs/DEPLOY.md](./docs/DEPLOY.md)**

- Web → **Vercel**
- API → **Railway**
- Postgres + pgvector → **Neon**

---

## License

MIT (personal portfolio project)
