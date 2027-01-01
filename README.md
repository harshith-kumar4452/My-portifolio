# Harshith Kumar: portfolio

A portfolio told as a walk through a 3D studio, with a guide who answers questions about the work, and a private Studio to
edit everything in it.
Next.js, React and TypeScript, deployed on Vercel from the `Frontend/` folder.

```bash
cd Frontend
npm install
npm run dev        # the site, at http://localhost:3000
npm run studio     # the site and its Studio with a stand-in database, at http://localhost:4320/admin
```

Nothing has to be set up to run it. `Frontend/.env.example` lists the optional services and where to get each key.

| Where | What |
| --- | --- |
| `Frontend/src/lib/content/` | The content: its rules (`schema.ts`) and what came with the code (`bundled.ts`) |
| `Frontend/src/app/(site)/` | The public pages |
| `Frontend/src/app/(studio)/`, `Frontend/src/studio/` | The Studio at `/admin` |
| `Frontend/src/lib/guide/` | The guide: what he understands, what he may do, his voice |
| `Frontend/supabase/` | The database: its one migration, and the stand-in for trying it without an account |
| `Frontend/src/workspace/` | The 3D room on the home page: the walk through it, its light, and what he does there |
| `character/`, `workspace/` | The 3D character and the room, and the scripts that build them |
| `DEVELOPMENT_STATUS.md` | What is done, what was checked, and what was not |
| [`ACTIVITY_LOG.md`](ACTIVITY_LOG.md) | Living handoff, completed work, release state and next actions |
| [`TECHNICAL_RECORD.md`](TECHNICAL_RECORD.md) | Stack, decision rationale, test inventory and actual test results |

On Vercel, the project's **Root Directory** is `Frontend`.

## Portfolio Studio

`/admin` edits the profile, projects, skills, achievements, résumé, files, the guide and the look of the site, without
touching code or deploying again. Changes stay in a private draft until they are published, and every published version
can be brought back. It keeps them in a [Supabase](https://supabase.com) project of yours:

1. Create a project on supabase.com. The free plan is enough to begin with.
2. Open **SQL Editor**, paste all of `Frontend/supabase/migrations/20261225120000_studio.sql` and run it.
3. Under **Authentication, Users**, add a user with your email address and a strong password, already confirmed.
4. Back in the SQL editor, make that user the owner. Nobody else gets in, even with an account:
   ```sql
   insert into studio.owners (id) select id from auth.users where email = 'you@example.com';
   ```
5. Under **Authentication, Sign In / Providers**, switch off new sign-ups.
6. In Vercel, under **Settings, Environment Variables**, add `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and
   `SUPABASE_SECRET_KEY`. All three are under **Settings, API Keys** in Supabase. The secret key belongs nowhere else.
7. Deploy again, and open `/admin`.

**Visitors.** From then on the Studio counts them, under *Visits*. Your own visits are left out while you are signed in. The
number of visitors so far appears in the footer once there are 100; *Website* has the switch for it. To see where people come
from, end the address you hand out with a name of your choice: `https://your-site/?from=resume`. What is counted, and that
nobody can be recognised by it, is explained to visitors at `/privacy`.

Reset a forgotten password on the existing user under Authentication in Supabase. Deleting the user also removes
Studio owner access. A replacement account needs a new owner grant even if the email is unchanged.

If the database cannot be reached, visitors keep seeing
the site.

To try it first, run `npm run studio` and sign in as the owner in `Frontend/supabase/local/people.json`. That database
lives in memory: nothing leaves the computer, and everything is gone when it stops.

## Contact form and question jar

With the Studio set up, messages and questions are kept in its database, where only the owner can read them.
Without it they can be kept in MongoDB: create a free Atlas cluster and a database user, allow access from anywhere
(Vercel has no fixed address), and set `MONGODB_URI`. Without either, both open the visitor's own mail app.

## Checks

```bash
npm run lint
npm run typecheck
npm test                 # unit tests, with the real database migration
npm run build
npx playwright test      # the site and the Studio in Chrome, against that build
```

Never commit real keys. `.env` files are ignored by git, except `.env.example`.

## Change the narration in Studio

Open /admin/voice. Listen to the samples, select a voice and publish. To use your own voice, choose **Download the words**, record each line as written and use the filenames in the download. Choose **Upload recordings** for a batch or **Your recording** beside one line. Preview each line, then publish. Uploaded lines take priority. **Take it out** restores the selected narrator where a matching recording exists. Edited wording needs a new recording. Until then visitors get captions. Mouth movement follows playback automatically. Keep the AI disclosure for generated speech, including a trained voice.

See [credits](CREDITS.md) for models, textures, fonts, icons and voices.
