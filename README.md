# Flöda

Multi-tenant campaign creator: write one brief and get AI-generated copy and images for Instagram, Facebook, Threads, LinkedIn, TikTok, YouTube, Google Ads, Meta Ads, email and SMS. Posts can be edited and exported. Instagram, Facebook and Threads can also be published directly via Meta. The UI is in Swedish.

Built with Next.js 16, Prisma 6 on PostgreSQL, NextAuth and Google Gemini.

## Getting started

1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env` and fill it in. At minimum, set `DATABASE_URL`, `NEXTAUTH_SECRET`, `AI_KEY_ENCRYPTION_SECRET` and `ADMIN_EMAIL`.
3. Create the database tables: `npx prisma db push`
4. Start the app: `npm run dev`, then open <http://lvh.me:3000>.

Use `lvh.me` rather than `localhost`, because the session cookie needs a domain with a dot. `lvh.me` resolves to your own machine.

## Workspaces

Each organisation is a workspace. Right now they're served at `/w/<slug>` ("path mode") so the app runs on a plain `*.vercel.app` domain. Subdomain routing (`<slug>.example.com`) is kept in comments. To switch, search the code for `SUBDOMAIN MODE`.

## Optional services

Each of these works without being configured, and can be set up in the admin settings or in `.env`:

- **S3:** image storage. Without it, files are saved to `storage/uploads/`. Direct publishing requires S3, because Meta must be able to fetch the image.
- **Meta and Threads apps:** direct publishing. Without them, connecting and publishing run in demo mode.
- **Resend:** sends the admin verification email. See `ALLOW_MOCK_ADMIN_EMAIL` in `.env.example`.

## Development

- Check your changes with `npx tsc --noEmit` and `npx eslint src`.
- The project is pre-production, with no migration history. After changing `prisma/schema.prisma`, run `npm run db:reset`. This wipes all data, so stop `next dev` first.
- Conventions are in [CLAUDE.md](CLAUDE.md).

## Deploying to Vercel

- Set `NEXT_PUBLIC_ROOT_DOMAIN` and `NEXTAUTH_URL` to the deployment's domain, plus the other variables from `.env.example`.
- Use S3, since Vercel doesn't keep files written to its disk.
- Keep Fluid Compute on. The AI routes set `maxDuration = 300`, which is over the 60-second limit without it.
