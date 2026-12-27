# The website

Next.js (App Router), React, TypeScript and Three.js. Needs Node 20.9 or newer. What the site is, how to set up the Studio and
how to run the checks is in the [README of the repository](../README.md).

## Where things are

- `src/lib/content/`: the content. Text is edited in the Studio at `/admin`; `bundled.ts` is what the site starts with.
- `src/app/(site)/`: the public pages. `src/app/(studio)/` and `src/studio/`: the Studio. `src/app/api/`: the endpoints.
- `src/workspace/`: the 3D room, the walk through it and what Mini Harshith does there.
- `src/lib/mini/`: his model, movements and looks. `src/lib/voice/`: his voice and how his mouth follows it.
- `src/lib/guide/`: what the guide understands and may do.
- `src/lib/visit.ts` and `src/lib/count.ts`: counting visitors without knowing them.
- `supabase/migrations/`: the database. `supabase/local/`: a stand-in for it, for `npm run studio` and the tests.
- `tests/unit`, `tests/e2e`, `tests/studio`: the tests.

## Settings

Copy `.env.example` to `.env.local`. Everything in it is optional and explained there. Set the same variables in Vercel, where
the project's root directory is `Frontend`.
