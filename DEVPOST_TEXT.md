# Devpost submission text (copy and paste)

## Project name
Rope Wars

## Tagline (short)
A daily tug of war in a Reddit post: pick a side, pull on the beat, and move one shared live rope with the whole community.

## About the project / description

**Rope Wars** is a daily two-team tug of war that lives inside a Reddit post.

Every day there's a new matchup that rotates automatically: Jollof vs Fried Rice, Number 10 vs Number 7, Team Phone vs Team Robot, Cats vs Dogs, Tea vs Coffee, Strikers vs Goalkeepers and more. Players pick a side, and they're locked in for the day. They choose one of six cartoon pullers, then step into a wrestling-ring arena to pull on the beat.

**Gameplay**
- Press START: your puller powers up, both teams march into the ring, the crowd roars and the lights go wild.
- After the referee's whistle, tap on the beat for 20 seconds. PERFECT and GOOD hits heave the rope and build combos. Mashing makes your team stumble.
- Your round becomes pull power (0–100), which is added to your team's total. **One shared rope moves live for everyone** viewing the post.
- 3 pulls per day. Come back tomorrow for a new matchup and a fresh rope.

**Power-ups:** hit 15 beats in a row and your puller's unique power-up drops. Tap it within 2 seconds or it's gone. Auntie Gele's Waist Wiggle doubles your pull, Spark's Static Shock freezes the rival team, Big Biceps' Mega Heave yanks the rope instantly, and more.

**The show:** fans for each team who jump and cheer, pulsing stage lights, a referee who whistles and points at the leader, and an end-of-round celebration where winners party under confetti and losers cry, pound the mat or roll around exhausted.

**How we built it:** Devvit Web (React, Tailwind, Hono), Redis for daily team and power state, Realtime for the live shared rope, and in-browser Web Audio beat detection with latency-compensated tap judging. The server re-validates every round (round IDs, minimum time, possible stats, recomputed power, daily pull limit), so the rope can't be faked.

**Why it fits Game of the Day:** it's short, it's daily, and it's social. Every player's 20 seconds matters to their whole team, and the community argues about the matchup in the comments.
