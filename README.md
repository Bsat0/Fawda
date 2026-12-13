# QuizSpark

Live quiz games for scouts, classrooms and friends. The host shows a PIN and a QR code on a big screen, and players join on their phones. Players need no app and no account: they pick a nickname and a character, then play.

## Who can do what

- **Players**: join with the PIN, the QR code or a challenge link. No account.
- **Owner**: the first account made on the site. The owner invites other hosts from Dashboard → Hosts and can turn hosts off.
- **Hosts**: sign up only through an invite link. They make, host and share their own quizzes.

## Put it online with Vercel

1. Import this GitHub repo into Vercel. Choose framework preset **Other**; leave the build settings empty.
2. In the Vercel project, open **Storage** → **Create Database** → **Neon** (free plan), and connect it to the project. This adds `DATABASE_URL`.
3. Redeploy. Open `/api/health` on your site: it should say `"storage": "neon"`.
4. Open the site, click **Host login**, and create the first account. That account is the owner.

No packages to install. The database table is created on its own.

## Run it on this Mac

```bash
node ~/QuizSpark/server.js
```

Then open http://localhost:4210. On your own computer, data is saved in `data/kv.json`. If `DATABASE_URL` is set, the Neon database is used instead.

## How it works

- `public/`: the pages, served as static files.
- `api/index.js`: the Vercel function for every `/api/...` call.
- `lib/app.js`: all the game logic, shared by Vercel and the local server.
- `lib/store.js`: storage, either Neon Postgres over HTTPS or a local JSON file.
- `server.js`: the local server.

Phones and the big screen ask for the game state about once a second. Timed steps (get ready → question → answers) are worked out from the clock, so nothing has to keep running between requests.

**Question types:** multiple choice (2–6 answers, one or more correct), true/false, typed answer (forgives small spelling mistakes), poll.

**Scoring:** up to 1000 points per question (faster correct answers score more), double-points questions, and an answer-streak bonus of +100 per streak step (up to +500).
