# Dozelia

![](./public/template.png)

A modern, opinionated starter template for building fast, accessible web applications.

## Tech Stack

- [Astro](https://astro.build/) v7
- [React](https://react.dev/) v19
- [TypeScript](https://www.typescriptlang.org/) v6
- [Tailwind CSS](https://tailwindcss.com/) v4
- [Supabase](https://supabase.com/)
- [Cloudflare Workers](https://workers.cloudflare.com/)

## Prerequisites

- Node.js v22.14.0 (as specified in `.nvmrc`)
- npm (comes with Node.js)

## Getting Started

1. Clone the repository:

```bash
git clone https://github.com/przeprogramowani/10x-astro-starter.git
cd 10x-astro-starter
```

2. Install dependencies:

```bash
npm install
```

3. Set up Supabase and configure environment variables — see [Supabase Configuration](#supabase-configuration) below.

4. Create a `.dev.vars` file for local Cloudflare dev secrets:

```bash
cp .env.example .dev.vars
```

5. Run the development server:

```bash
npm run dev
```

## Available Scripts

See the `scripts` section of `package.json` for the full list (`dev`, `build`, `preview`, `lint`, `lint:fix`, `format`, `smoke`). Two are worth calling out:

- `npm run dev` - Cloudflare workerd runtime (not Node)
- `npm run smoke` - Smoke-tests the auth flow against a running server; set `BASE_URL` (defaults to `http://localhost:4321`)

## Project Structure

```md
.
├── src/
│ ├── components/ # UI components (Astro & React), incl. auth/ and ui/
│ ├── layouts/ # Astro layouts
│ ├── lib/ # Supabase client, utils, config-status helpers
│ ├── pages/ # Astro pages
│ │ ├── api/auth/ # Auth API endpoints
│ │ └── auth/ # Auth pages (signin, signup, confirm-email)
│ ├── styles/ # Global CSS
│ └── middleware.ts # Auth/session middleware
├── public/ # Public assets
├── supabase/ # Local Supabase config
├── wrangler.jsonc # Cloudflare Workers config
```

## Supabase Configuration

This project uses [Supabase](https://supabase.com/) for authentication. Environment variables are declared via Astro's `astro:env` schema and are treated as **server-only secrets** — they are never exposed to the client.

### First-time setup (local, no cloud project needed)

Requires [Docker](https://www.docker.com/) and ~7 GB RAM.

1. Create your `.env` file:

```bash
cp .env.example .env
```

2. Initialize the local Supabase project (creates a `supabase/` config folder):

```bash
npx supabase init
```

3. Start the local stack (downloads Docker images on first run):

```bash
npx supabase start
```

4. Copy the credentials printed by the CLI into your `.env` and `.dev.vars`:

```
SUPABASE_URL=http://127.0.0.1:54321
SUPABASE_KEY=<anon key from CLI output>
```

5. To stop the stack when done:

```bash
npx supabase stop
```

The local Studio UI is available at `http://localhost:54323`.

Database schema is managed via `supabase/migrations/`, applied automatically by `npx supabase start` (fresh bootstrap) or `npx supabase db reset` (existing local instance) — no additional manual setup step is required.

### Using a cloud Supabase project instead

If you prefer to use a hosted Supabase project, add these variables to your `.env` and `.dev.vars` files:

| Variable       | Description                                                |
| -------------- | ---------------------------------------------------------- |
| `SUPABASE_URL` | Project URL from Supabase dashboard → Settings → API       |
| `SUPABASE_KEY` | `anon` public key from Supabase dashboard → Settings → API |

```
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_KEY=<anon-key>
```

### Email confirmation in local development

By default Supabase requires email confirmation before a user can sign in. To skip this during local development:

1. Open the Supabase dashboard for your project
2. Go to **Authentication → Email → Confirm email**
3. Toggle it **off**

Users can then sign in immediately after sign-up without clicking a confirmation link.

### Auth routes

| Route                 | Description                                                             |
| --------------------- | ----------------------------------------------------------------------- |
| `/auth/signin`        | Email/password sign-in form                                             |
| `/auth/signup`        | Email/password sign-up form                                             |
| `/auth/confirm-email` | Post-signup "check your inbox" page                                     |
| `/dashboard`          | Example protected page (redirects to `/auth/signin` if unauthenticated) |

Route protection is handled in `src/middleware.ts`. Add paths to the `PROTECTED_ROUTES` array there to require authentication.

## Deployment

This project deploys to [Cloudflare Workers](https://workers.cloudflare.com/).

1. Build the project:

```bash
npm run build
```

2. Deploy with Wrangler:

```bash
npx wrangler deploy
```

Set `SUPABASE_URL` and `SUPABASE_KEY` as secrets in your Cloudflare dashboard or via `npx wrangler secret put`.

## Smoke test

`scripts/smoke.mjs` is a dependency-free Node script that walks the whole auth flow (sign-up, sign-in, protected page, sign-out, account deletion) over HTTP. The account-deletion step needs `SUPABASE_SERVICE_ROLE_KEY` set on the server under test. Run it against the dev server or the production preview after dependency upgrades:

```bash
npm run dev            # or: npm run build && npm run preview
BASE_URL=http://localhost:4321 npm run smoke
```

It needs a reachable Supabase instance (local or cloud) with email confirmation disabled.

> **Note:** this script exists primarily to guard the development of the starter itself — it is a fast sanity check that dependency upgrades did not break the build, the Cloudflare adapter or the Supabase auth flow. It is **not** a substitute for a real test suite. Once you build your own product on top of this starter, add proper tests (unit, integration, end-to-end) suited to your application.

## Emails

Auth emails are Polish. Templates live in `supabase/templates/*.html`, subjects and paths in `supabase/config.toml` (`[auth.email.template.*]`); `npm test` pins them. Local changes do **not** reach the hosted project. To publish them, create a personal access token (Supabase dashboard → Account → Access Tokens) and run:

```bash
SUPABASE_ACCESS_TOKEN=... SUPABASE_PROJECT_REF=... npm run emails:apply
SUPABASE_ACCESS_TOKEN=... SUPABASE_PROJECT_REF=... npm run emails:check   # read-only; exits non-zero on any difference
```

Only the mailer subject/template fields are written; `site_url` and other auth settings are left alone. Hosted Supabase's built-in sender only mails team members until custom SMTP is configured.

## CI

GitHub Actions runs two jobs on every push and PR to `master`:

- **ci** — lint, `astro check` and build. Configure `SUPABASE_URL` and `SUPABASE_KEY` as repository secrets for the build step.
- **smoke** — starts a local Supabase via the Supabase CLI, builds, serves the production preview on the Cloudflare runtime and runs `npm run smoke` against it, then checks that `auth.users`, `public.profiles` and `public.doses` are empty (the smoke account was deleted). No secrets required.

## License

MIT
