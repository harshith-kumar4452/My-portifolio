# Harshith Kumar: portfolio

Next.js (App Router), TypeScript, Three.js. Needs Node 20.9 or newer.

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
npm start        # serve the production build
```

## Where things are

- `src/lib/data.ts`: projects, achievements, leadership, skills, education. Edit text here.
- `src/lib/site.ts`: name, email, profile links, navigation.
- `src/app/page.tsx`: home page. `src/app/work/[slug]/page.tsx`: case studies.
- `src/app/globals.css`: colours, type and layout.
- `src/components/cube-scene.js`: the playable Rubik's cube.
- `src/lib/inbox.ts`: where messages and questions are kept.
- `public/work/`: project screenshots.

## Settings

Copy `.env.example` to `.env.local`. Everything in it is optional. Without a database the contact form and the question jar
open the visitor's own mail app. Set the same variables in Vercel. `NEXT_PUBLIC_SITE_URL` is optional and
overrides the address used in sitemap and sharing tags.

On Vercel, the project's root directory is `Frontend`.
