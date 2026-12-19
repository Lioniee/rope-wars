<p align="center">
  <img src="public/art/rope_wars_logo_v2.jpg" alt="Rope Wars" width="560">
</p>

**A daily two-team tug of war that lives inside a Reddit post.** Built for **Reddit's Game of the Day Hackathon** (Devpost, December 2026).

**Play:** [Rope Wars on Reddit](https://www.reddit.com/r/rope_wars_dev/s/y4sWXmQcbb) · **App page:** [developers.reddit.com/apps/rope-wars](https://developers.reddit.com/apps/rope-wars)

<p align="center">
  <img src="public/art/matchup_jollof_vs_fried_rice_v2.jpg" alt="Jollof vs Fried Rice" width="32%">
  <img src="public/art/matchup_10_vs_7_v2.jpg" alt="Number 10 vs Number 7" width="32%">
  <img src="public/art/matchup_phone_vs_robot_v2.jpg" alt="Team Phone vs Team Robot" width="32%">
</p>

Every day brings a **new matchup**: Jollof vs Fried Rice, Number 10 vs Number 7, Team Phone vs Team Robot, Cats vs Dogs, Tea vs Coffee, Strikers vs Goalkeepers, Early Birds vs Night Owls and more. Choose your team, step into the wrestling ring, and pull on the beat. Every player's pulls move **one shared, live rope**, so the whole community decides which side wins the day.

## How to play

1. **Pick a side.** Open the post and choose a team. You're locked in for the day: no switching!
2. **Choose your puller.** Pick one of six characters. Each one has its own power-up.
3. **Press START.** Your puller powers up outside the ring, both teams march in, the crowd erupts and the lights go wild.
4. **Pull on the beat.** After the referee's whistle and "3, 2, 1, PULL!", tap anywhere when the closing ring hits the PULL button. You get 20 seconds.
   - **PERFECT** (±70 ms) and **GOOD** (±140 ms) hits heave the rope your way and build your combo (up to x3 points).
   - Misses and button-mashing make your team stumble and cost you power.
5. **Move the shared rope.** Your round becomes **pull power (0–100)**, which is added to your team's total. The live rope in the post moves for everyone, in real time.
6. **Come back.** You get **3 pulls a day**. Every new day (UTC) brings a brand-new matchup, a fresh rope and a new side to pick.

## Power-ups ⚡

Hit **15 beats in a row** and your puller's power-up drops next to the PULL button. **Tap it within 2 seconds or it's gone!** You get one power-up per round, and using it adds **+8 pull power** (checked on the server).

| Puller | Power-up | Effect |
|---|---|---|
| Spark | ⚡ Static Shock | The other team freezes and stops pulling for 6 s |
| Chef Ladle | 🌶️ Pepper Soup | Double points for 6 s |
| Auntie Gele | 💃 Waist Wiggle | She wiggles her waist: every hit pulls twice as hard for 6 s |
| Big Biceps | 💪 Mega Heave | One giant yank of the rope, plus 500 points |
| Bolt-9000 | 🛡️ Overdrive Shield | Misses can't break your combo for 6 s |
| Whiskers | 🐾 Cat Reflexes | Timing window twice as wide for 6 s |

## The show

- A cartoon wrestling arena, with fans for each team cheering, jumping and flashing cameras, plus spotlights and LED strips that pulse on the beat.
- A referee who whistles the start and the end, and points at whichever team is winning.
- After the final whistle, the winners jump and celebrate under confetti while the losers fall apart: crying with hands on head, pounding the mat, or rolling on the floor exhausted.

## Tech stack

| Part | Built with |
|---|---|
| Platform | Devvit Web (Reddit's developer platform) |
| Client | React 19, Tailwind CSS 4, Vite, TypeScript |
| Server | Hono on Devvit's serverless Node.js |
| Data | Redis (per-day teams, pulls and power) |
| Live updates | Devvit Realtime |
| Audio | Web Audio API |

## How it works

- **Redis** stores teams, pulls, each player's power and their chosen puller, all per day.
- **Realtime** broadcasts every rope change, so all viewers see the rope move live.
- **Beat detection** runs in the browser with the Web Audio API. Taps are judged against the audio clock, with speaker latency compensated.
- **Anti-cheat:** the server issues a round ID, enforces a minimum round time, checks that the stats are possible, recomputes pull power itself, limits players to 3 pulls a day, and only grants the power-up bonus when the combo really reached 15.

## Running it

You need **Node.js 24+** and a Reddit developer account (`npm run login`).

```bash
npm install
npm run dev     # playtest on your test subreddit
```

Use the subreddit menu action **"Create Rope Wars post"** to add a game post.

All art, characters and sounds are original to this project. There are no external APIs or network calls.

Licensed under BSD-3-Clause (see [LICENSE](LICENSE)).
