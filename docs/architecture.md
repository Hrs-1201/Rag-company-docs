# Architecture — Company Docs Q&A (RAG)

## High-level flow

```mermaid
flowchart LR
  U[User] --> UI[Chat + Docs UI]
  UI --> API[RAG API]
  API --> DB[(PostgreSQL + pgvector)]
  API --> LLM[Embeddings + Chat LLM]
  UI --> FS[Document Files]

  subgraph Ingest
    FS --> CHUNK[Chunk Text]
    CHUNK --> EMB[Create Embeddings]
    EMB --> DB
  end

  subgraph Ask
    UI -->|question| RET[Retrieve top chunks]
    RET --> DB
    RET --> GEN[Generate grounded answer]
    GEN --> LLM
    GEN --> UI
  end
```

## Components

| Piece | Role |
| --- | --- |
| `apps/web` | Login, document upload/list, chat UI with citations |
| `services/api` | Auth, upload, ingest, retrieve, generate |
| `services/api/src/rag/ingest.ts` | Extract text → chunk → embed → store |
| `services/api/src/rag/retrieve.ts` | Embed question → cosine similarity top-k |
| `services/api/src/rag/generate.ts` | Prompt LLM with context → answer + citations |
| PostgreSQL + pgvector | Users, docs, chunk vectors, chat history |

## Ingest (planned)

1. Accept PDF / Markdown / TXT upload  
2. Extract plain text  
3. Split into overlapping chunks  
4. Embed each chunk (`text-embedding-3-small`, 1536 dims)  
5. Store in `chunks`; set `documents.status = ready`

## Ask (planned)

1. Embed the user question  
2. Retrieve top-k chunks via vector search  
3. Generate a grounded answer; if context is weak, say so (no invention)  
4. Return `{ answer, citations: [{ filename, snippet, documentId }] }`  
5. Persist messages (assistant row stores `citations` JSON)

## Schema

See `db/migrations/001_init.sql` for exact DDL matching Phase A Project 1.
