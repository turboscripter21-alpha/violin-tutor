# Cloud save (optional, free)

Violin Tutor works fully offline: everything (progress, library, settings) is stored
in the browser's localStorage, with **Settings → Export backup / Import backup** for
moving between devices.

Cloud save adds automatic sync with a private **sync code** (no account, no password).
It needs a free Neon Postgres database, which only the owner can create:

1. Sign in at <https://neon.tech> (free plan) and create a project (region near India,
   e.g. *AWS ap-south-1 / Singapore*).
2. Copy the **pooled connection string** (`postgresql://…?sslmode=require`).
3. In Vercel → project **violin-tutor** → Settings → Environment Variables, add
   `DATABASE_URL` = that string (Production + Preview). Or run:
   `vercel env add DATABASE_URL production`
4. Redeploy. The table `vt_sync` is created automatically on first use:

```sql
create table if not exists vt_sync (
  id text primary key,          -- sha256 of the device's sync code
  data jsonb not null,          -- the same JSON as "Export backup"
  updated_at timestamptz not null default now()
);
```

The API lives in `app/api/sync/route.ts`; the client adapter (`httpCloud`) is in
`lib/storage.ts`. To use another database, implement the `CloudAdapter` interface.
