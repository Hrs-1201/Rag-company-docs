# api

Express + TypeScript RAG API.

- Auth (signup / login / JWT)
- Document upload + ingest (extract → chunk → embed → store)
- Chat with retrieval and grounded answers + citations

Run from the repo root:

```bash
npm run db:up
npm run db:migrate
npm run dev:api
```

Listens on http://localhost:4000. See root README for env vars and demo login.
