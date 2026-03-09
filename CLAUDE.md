# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev          # Start dev server (Turbopack) at localhost:3000
npm run build        # Production build
npm run lint         # ESLint
npm test             # Run all Vitest tests
npm test -- --run    # Run tests once (no watch mode)
npm run setup        # Install deps + prisma generate + prisma migrate dev
npm run db:reset     # Reset database (destructive)
npx prisma studio    # Open Prisma GUI
```

To run a single test file:
```bash
npm test -- src/lib/transform/__tests__/jsx-transformer.test.ts
```

## Architecture

**UIGen** is an AI-powered React component generator. Users describe components in chat, Claude generates code using tool calls, and the result is previewed live in an iframe — all without writing to disk.

### Data Flow

1. User sends a message in the chat UI
2. `POST /api/chat` streams a response using Vercel AI SDK (`streamText`)
3. Claude calls tools (`str_replace_editor`, `file_manager`) to manipulate a virtual file system
4. The virtual FS is serialized to JSON and saved in the `Project.data` DB column
5. `PreviewFrame` transforms the virtual FS files into an iframe via Babel + import maps

### Key Abstractions

- **Virtual File System** (`src/lib/file-system.ts`): In-memory FS with Map-based tree, serializable to JSON for DB persistence. All file operations go through this class.
- **LLM Provider** (`src/lib/provider.ts`): Returns real Anthropic Claude Haiku 4.5 when `ANTHROPIC_API_KEY` is set, otherwise a `MockLanguageModel` with static examples.
- **JSX Transformer** (`src/lib/transform/jsx-transformer.ts`): Babel standalone transpiles JSX → ES6, builds an import map resolving `@/` aliases and third-party packages via `esm.sh`, then generates iframe-ready HTML.
- **AI Tools** (`src/lib/tools/`): `str_replace_editor` (create/view/edit files) and `file_manager` (rename/delete) — these are the only way the AI modifies the virtual FS.

### State Management

- **FileSystemContext** + **ChatContext** are the two React contexts managing client state
- Server state lives in SQLite via Prisma; `Project.messages` and `Project.data` are JSON-serialized strings
- Auth uses JWT stored in an `auth-token` httpOnly cookie (7-day TTL); `jose` + `bcrypt`

### Routing

- `/` — Home; server component that checks auth and redirects to the user's first project
- `/[projectId]` — Project editor; async server component loading project data from DB
- `/api/chat` — Streaming POST endpoint (120s timeout, max 10k tokens, Anthropic prompt caching enabled)
- Server actions in `src/actions/` handle auth (`signIn`, `signUp`, `signOut`, `getUser`) and project CRUD

### Testing

Tests live in `__tests__/` directories co-located with the code they test. Environment is `jsdom`. Coverage includes the JSX transformer, virtual FS, chat context, and UI components.

### Environment Variables

| Variable | Required | Notes |
|---|---|---|
| `ANTHROPIC_API_KEY` | No | Falls back to mock static examples if unset |
| `JWT_SECRET` | No | Auto-generates insecure fallback in dev |
