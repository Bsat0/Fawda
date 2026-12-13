# QuizSpark

Live quiz games for scouts, classrooms and friends. The host shows a PIN on a big screen and players join on their phones. No app and no sign-up needed for players.

## Run it on this Mac

```bash
node ~/QuizSpark/server.js
```

Then open http://localhost:4210. Players on the same Wi-Fi can join with your Mac's local address, e.g. `http://192.168.1.20:4210`.

No packages to install. Everything (accounts, quizzes, reports) is saved in `data/db.json`.

## What's inside

| Page | What it does |
|---|---|
| `/` | Home page with the big "Join a game" box |
| `/play.html` | Player screen: PIN → nickname + avatar → answer on your phone |
| `/host.html` | Big-screen host view: lobby, questions, timer, answer chart, scoreboard, podium |
| `/editor.html` | Quiz editor: 4 question types, paste a whole quiz from text, autosave |
| `/dashboard.html` | Creator + player dashboard: quizzes, challenges, reports, my results, profile |
| `/discover.html` | Public quizzes and starter quizzes; host, play solo, or copy |
| `/challenge.html` | Self-paced challenge (shareable code + leaderboard) and solo practice |
| `/report.html` | Results per player and per question, spreadsheet download |

**Question types:** multiple choice (2–6 answers, one or more correct), true/false, typed answer (forgives small spelling mistakes), poll.

**Scoring:** up to 1000 points per question (faster correct answers score more), double-points questions, and an answer-streak bonus of +100 per streak step (up to +500).

## Putting it online

Live games need a server that keeps running (not plain static hosting). Any Node host works, for example Render, Railway, Fly.io or a small VPS:

- Start command: `node server.js`
- Set the `PORT` environment variable if the host requires it.
- Set `DATA_DIR` to a persistent disk folder so accounts and quizzes survive restarts.
