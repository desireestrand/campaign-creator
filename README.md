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

Each organisation is a workspace. `NEXT_PUBLIC_TENANT_ROUTING` sets where workspaces are served:

| Value | Address | Use |
|---|---|---|
| `path` (default) | `example.com/w/<slug>` | Testing. Works on any domain, including `*.vercel.app`, which has no wildcard subdomains. |
| `subdomain` | `<slug>.example.com` | Live. Needs a wildcard DNS record (`*.example.com`) pointing at the app. |

All routing logic is in [src/lib/domain.ts](src/lib/domain.ts) and [src/proxy.ts](src/proxy.ts). The value is read at build time, so redeploy after changing it.

## Optional services

Each of these works without being configured, and can be set up in the admin settings or in `.env`:

- **S3:** image storage. Without it, files are saved to `storage/uploads/`. Direct publishing requires S3, because Meta must be able to fetch the image.
- **Meta and Threads apps:** direct publishing. Without them, connecting and publishing run in demo mode.
- **Resend:** sends the admin verification email. Without it, `npm run dev` shows the verification link on screen instead. In production the email is required.

## Development

### Code

- The codebase is fully TypeScript (`allowJs` is off). Write all new code as `.ts`/`.tsx`, with no `any` or `@ts-ignore` to silence errors.
- Components live in feature folders under `src/components/` (`layout`, `ui`, `auth`, `campaigns`, `workspace`, `settings`, `admin`). Import them as `@/components/<folder>/<Name>`, also between components.
- UI copy is in Swedish.
- Check your changes with `npx tsc --noEmit` and `npx eslint src`.

### Database

The project is pre-production: there is no migration history and no data worth keeping.

- After any change to `prisma/schema.prisma`, run `npm run db:reset` (`prisma db push --force-reset`, which also regenerates the Prisma client). This wipes all data. Stop `next dev` first, otherwise Windows locks the Prisma engine file.
- Write the schema for how things should be now. No backfills, compatibility defaults or code paths for older data.
- Don't add `prisma/migrations`. Introduce real migrations only when there is production data to keep.

## Deploying to Vercel

- Set `NEXT_PUBLIC_ROOT_DOMAIN` and `NEXTAUTH_URL` to the deployment's domain, plus the other variables from `.env.example`.
- Use S3, since Vercel doesn't keep files written to its disk.
- Keep Fluid Compute on. The AI routes set `maxDuration = 300`, which is over the 60-second limit without it.

## Going live

Every testing-only setting is an environment variable, so going live needs no code changes. Then redeploy.

1. **Domain:** add your own domain in Vercel, both `example.com` and the wildcard `*.example.com`. Set `NEXT_PUBLIC_ROOT_DOMAIN=example.com` and `NEXTAUTH_URL=https://example.com`.
2. **Workspace addresses:** set `NEXT_PUBLIC_TENANT_ROUTING=subdomain`. A workspace at `/w/<slug>` then lives at `<slug>.example.com`, with the same slug.
3. **Admin email:** set `RESEND_API_KEY` and `EMAIL_FROM` with a verified sending domain.
4. **Storage:** configure S3. To give light, transparent logos a dark background, also allow `GET` from your domain in the bucket's CORS settings.
5. **Direct publishing:** add the Meta and Threads app credentials, and register the redirect URIs shown in the admin settings with each app.
6. **Database:** when there's data worth keeping, stop using `db:reset` and start using Prisma migrations.
