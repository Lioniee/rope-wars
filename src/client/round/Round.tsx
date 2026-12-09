import { useCallback, useEffect, useRef, useState } from 'react';
import type { Matchup, TeamSide } from '../../shared/api';
import {
  POWER_SECONDS,
  POWER_STREAK,
  POWER_WINDOW_S,
  characterInfo,
  type CharacterId,
} from '../../shared/characters';
import { Arena, type IntroPhase, type Pose } from '../components/Arena';
import type { RefPose } from '../components/Referee';
import type { AudioEngine } from './audio';
import type { BeatGrid } from './beat';
import {
  COUNT_IN_BEATS,
  GOOD_WINDOW,
  ROUND_SECONDS,
  judgeTap,
  multiplier,
  newStats,
  type Judgement,
  type RoundStats,
} from './scoring';

type Props = {
  engine: AudioEngine;
  grid: BeatGrid;
  matchup: Matchup;
  mySide: TeamSide;
  myCharacter: CharacterId;
  onDone: (stats: RoundStats, totalBeats: number, powerUsed: boolean) => void;
};

type Feedback = { judgement: Judgement; offsetMs: number; points: number; id: number };

const COUNT_LABELS = ['3', '2', '1', 'PULL!'];

// Entrance before the music (seconds): power up outside the ring → teams walk in → crowd + light show.
const INTRO = { power: 1.6, walk: 1.9, hype: 2.2 };
// After the final whistle: the celebration plays for this long before the results.
const FINALE_S = 4.2;
// Big Biceps' Mega Heave: one instant yank of the rope, plus bonus points.
const MEGA_HEAVE = { tug: 0.35, points: 500 };

const FEEDBACK_TEXT: Record<Judgement, string> = {
  perfect: 'PERFECT!',
  good: 'GOOD',
  miss: 'MISS',
};

// How much each tap / opponent beat drags the rope this round (-1..1 toward you).
const TUG = { perfect: 0.07, good: 0.055, miss: -0.05, rivalBeat: -0.035 };

export const Round = ({ engine, grid, matchup, mySide, myCharacter, onDone }: Props) => {
  const team = mySide === 'A' ? matchup.teamA : matchup.teamB;
  const { period } = grid;
  const totalBeats = Math.floor(ROUND_SECONDS / period);

  // Timeline in audio-clock seconds, fixed when the round mounts.
  const timeline = useRef<{
    walkAt: number;
    hypeAt: number;
    firstBeat: number;
    roundStart: number;
    roundEnd: number;
  } | null>(null);
  const stats = useRef<RoundStats>(newStats());
  const finished = useRef(false);
  const ringRef = useRef<HTMLDivElement>(null);
  const targetRef = useRef<HTMLDivElement>(null);
  const feedbackId = useRef(0);

  const info = characterInfo(myCharacter);
  // Plain strings (not the matchup object) so the live rope refresh can't restart the round.
  const nameA = matchup.teamA.name;
  const nameB = matchup.teamB.name;
  const powerLabel = `${info.name.toUpperCase()} POWERS UP!`;
  const [countLabel, setCountLabel] = useState<string | null>(powerLabel);
  const [intro, setIntro] = useState<IntroPhase>('power');
  const [secondsLeft, setSecondsLeft] = useState(ROUND_SECONDS);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [tug, setTug] = useState(0);
  const [myPose, setMyPose] = useState<Pose>({ kind: 'idle', id: 0 });
  const [theirPose, setTheirPose] = useState<Pose>({ kind: 'idle', id: 0 });
  const [refPose, setRefPose] = useState<RefPose>('idle');
  const [beat, setBeat] = useState(0);
  const [hype, setHype] = useState({ A: 0, B: 0 });
  const [flash, setFlash] = useState(0);
  const [offer, setOffer] = useState(false);
  const [powerActive, setPowerActive] = useState(false);
  const [powerBanner, setPowerBanner] = useState(0);
  const [finale, setFinale] = useState<TeamSide | null>(null);
  // Power-up bookkeeping in refs so the animation loop and taps see the latest values.
  const streak = useRef(0);
  const offerUntil = useRef<number | null>(null);
  const powerUsed = useRef(false);
  const powerUntil = useRef(0);
  const powerOn = useRef(false);
  const theirSide: TeamSide = mySide === 'A' ? 'B' : 'A';
  const hypeSide = (side: TeamSide) => setHype((h) => ({ ...h, [side]: h[side] + 1 }));
  const tugRef = useRef(0);
  const poseId = useRef(1);
  const moveTug = (delta: number) => {
    tugRef.current = Math.max(-1, Math.min(1, tugRef.current + delta));
    setTug(tugRef.current);
  };

  // Keep the latest onDone without restarting the round when the parent re-renders
  // (the live rope refreshes every few seconds).
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    // Entrance first: your fighter powers up, the teams walk in, the crowd and lights go wild.
    const introStart = engine.ctx.currentTime + 0.1;
    const walkAt = introStart + INTRO.power;
    const hypeAt = walkAt + INTRO.walk;
    engine.powerUp(introStart + 0.05);
    engine.play('cheer', 0.8, hypeAt);
    engine.buzz(hypeAt, INTRO.hype);
    // ...then the music starts and the count-in begins.
    const musicStart = hypeAt + INTRO.hype;
    engine.startMusic(musicStart);
    const firstBeat = musicStart + grid.offset;
    const roundStart = firstBeat + COUNT_IN_BEATS * period;
    const roundEnd = roundStart + totalBeats * period;
    timeline.current = { walkAt, hypeAt, firstBeat, roundStart, roundEnd };
    // Referee whistles to start and to end the round; the crowd roars on the start.
    engine.whistle(roundStart - 0.05, 0.5);
    engine.play('cheer', 0.35, roundStart);
    engine.whistle(roundEnd, 0.7);

    let raf = 0;
    let lastBeat = -1;
    let lastLabel: string | null = powerLabel;
    let lastIntro: IntroPhase = 'power';
    let lastHypeTick = -1;
    let lastSeconds = ROUND_SECONDS;
    let lastRef: RefPose = 'idle';
    let lastPulse = -1;
    let winner: TeamSide | null = null;
    let lastFinaleTick = -1;

    const frame = () => {
      const t = timeline.current;
      if (!t) return;
      const heard = engine.heardTime();

      // Approaching ring: shrinks onto the target exactly on each beat.
      const beatPos = (heard - t.firstBeat) / period;
      const progress = beatPos - Math.floor(beatPos);
      const ring = ringRef.current;
      const target = targetRef.current;
      if (ring && target) {
        const visible = heard >= t.firstBeat - period;
        ring.style.opacity = visible ? String(0.35 + 0.65 * progress) : '0';
        ring.style.transform = `translate(-50%, -50%) scale(${1 + 1.6 * (1 - progress)})`;
        const onBeat = visible && (progress < 0.12 || progress > 0.95);
        target.style.transform = `translate(-50%, -50%) scale(${onBeat ? 1.08 : 1})`;
      }

      // Entrance phases.
      const phase: IntroPhase = heard < t.walkAt ? 'power' : heard < t.hypeAt ? 'walk' : heard < musicStart ? 'hype' : null;
      if (phase !== lastIntro) {
        lastIntro = phase;
        setIntro(phase);
      }
      if (phase === 'hype') {
        // Crowd jumps and the ring LEDs flash fast while the lights roll.
        const tick = Math.floor((heard - t.hypeAt) / 0.28);
        if (tick > lastHypeTick) {
          lastHypeTick = tick;
          setBeat((b) => b + 1);
          setHype((h) => ({ A: h.A + 1, B: h.B + 1 }));
        }
      }

      // Power-up offer runs out after POWER_WINDOW_S; an active power-up wears off.
      if (offerUntil.current !== null && heard > offerUntil.current) {
        offerUntil.current = null;
        setOffer(false);
      }
      if (powerOn.current && heard > powerUntil.current) {
        powerOn.current = false;
        setPowerActive(false);
      }

      // Final whistle: the team that dragged the rope wins the round and celebrates.
      if (heard >= t.roundEnd && winner === null) {
        winner = tugRef.current >= 0 ? mySide : theirSide;
        offerUntil.current = null;
        setOffer(false);
        powerOn.current = false;
        setPowerActive(false);
        setFinale(winner);
        engine.stopMusic(1.5);
        engine.play('cheer', 0.8);
      }
      if (winner !== null) {
        const tick = Math.floor((heard - t.roundEnd) / 0.35);
        if (tick > lastFinaleTick) {
          lastFinaleTick = tick;
          hypeSide(winner);
          setBeat((b) => b + 1);
        }
      }

      // Entrance labels, then the count-in on the four beats before the round.
      let label: string | null = null;
      if (winner !== null) label = `${(winner === 'A' ? nameA : nameB).toUpperCase()} WINS THE ROUND!`;
      else if (phase === 'power') label = powerLabel;
      else if (phase === 'walk') label = 'INTO THE RING!';
      else if (phase === 'hype') label = 'LET’S GO!';
      else if (heard < t.firstBeat) label = 'Get ready…';
      else if (heard < t.roundStart) label = COUNT_LABELS[Math.floor(beatPos)] ?? null;
      else if (heard < t.roundStart + period * 0.8) label = 'PULL!';
      if (label !== lastLabel) {
        lastLabel = label;
        setCountLabel(label);
      }

      // Lights + crowd bounce on every beat, from the count-in onward.
      const pulse = Math.floor(beatPos);
      if (pulse > lastPulse && heard >= t.firstBeat) {
        lastPulse = pulse;
        setBeat((b) => b + 1);
      }

      // Referee: whistle in mouth for the count-in, blows on PULL!, then points at the leader.
      let ref: RefPose = 'idle';
      if (winner !== null && heard >= t.roundEnd + 0.6) ref = winner === 'A' ? 'point-left' : 'point-right';
      else if (heard >= t.roundEnd - 0.05) ref = 'whistle';
      else if (heard >= t.firstBeat + period * 2 && heard < t.roundStart + period) ref = 'whistle';
      else if (heard >= t.roundStart && Math.abs(tugRef.current) > 0.12) {
        const leaderOnLeft = (tugRef.current > 0) === (mySide === 'A');
        ref = leaderOnLeft ? 'point-left' : 'point-right';
      }
      if (ref !== lastRef) {
        lastRef = ref;
        setRefPose(ref);
      }

      // The other team heaves on every beat of the round.
      const roundBeat = Math.floor((heard - t.roundStart) / period);
      if (roundBeat > lastBeat && roundBeat >= 0 && roundBeat < totalBeats) {
        lastBeat = roundBeat;
        // Spark's Static Shock freezes the other team.
        const frozen = powerOn.current && myCharacter === 'spark';
        if (!frozen) {
          tugRef.current = Math.max(-1, Math.min(1, tugRef.current + TUG.rivalBeat));
          setTug(tugRef.current);
          setTheirPose({ kind: 'heave', id: poseId.current++ });
        }
        // Their fans go wild every 4th beat, or when they take the lead.
        if (roundBeat % 4 === 2 || tugRef.current < -0.3) hypeSide(theirSide);
      }

      const secs = Math.max(0, Math.ceil(Math.min(ROUND_SECONDS, t.roundEnd - heard)));
      if (secs !== lastSeconds) {
        lastSeconds = secs;
        setSecondsLeft(secs);
      }

      if (heard >= t.roundEnd + FINALE_S && !finished.current) {
        finished.current = true;
        onDoneRef.current(stats.current, totalBeats, powerUsed.current);
        return;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      if (!finished.current) engine.stopMusic(0.2);
    };
  }, [engine, grid.offset, period, totalBeats, mySide, theirSide, powerLabel, myCharacter, nameA, nameB]);

  const tap = useCallback(
    (eventTime: number) => {
      const t = timeline.current;
      if (!t || finished.current) return;
      const songTime = engine.heardTime(eventTime) - t.roundStart;
      // Ignore taps during the count-in and after the final beat.
      if (songTime < -GOOD_WINDOW || songTime > totalBeats * period) return;
      const active = powerOn.current ? myCharacter : null;
      const comboBefore = stats.current.combo;
      const result = judgeTap(stats.current, songTime, period, totalBeats, active === 'kitty' ? 2 : 1);
      const hit = result.judgement !== 'miss';
      if (hit) {
        engine.play('creak', result.judgement === 'perfect' ? 0.9 : 0.6);
      }
      // Bolt-9000's Overdrive Shield: a miss doesn't break the combo.
      if (!hit && active === 'bolt') stats.current.combo = comboBefore;
      // Chef Ladle's Pepper Soup: double points.
      if (hit && active === 'chef') {
        stats.current.score += result.points;
        result.points *= 2;
      }
      // Auntie Gele's Waist Wiggle: hits pull the rope twice as hard.
      moveTug(TUG[result.judgement] * (hit && active === 'gele' ? 2 : 1));

      // A POWER_STREAK hit streak drops your power-up (once per round, unless you let it expire).
      streak.current = hit ? streak.current + 1 : 0;
      if (!powerUsed.current && offerUntil.current === null && streak.current >= POWER_STREAK) {
        streak.current = 0;
        offerUntil.current = engine.heardTime() + POWER_WINDOW_S;
        setOffer(true);
        engine.whistle(engine.ctx.currentTime, 0.12, 0.15);
      }
      setMyPose({
        kind: result.judgement === 'perfect' ? 'strong' : result.judgement === 'good' ? 'heave' : 'stumble',
        id: poseId.current++,
      });
      if (result.judgement === 'perfect') {
        setFlash((f) => f + 1);
        hypeSide(mySide);
      } else if (result.judgement === 'good' && stats.current.combo % 4 === 0) {
        hypeSide(mySide);
      }
      setScore(stats.current.score);
      setCombo(stats.current.combo);
      setFeedback({ ...result, id: feedbackId.current++ });
    },
    [engine, period, totalBeats, mySide, myCharacter]
  );

  const activatePower = useCallback(() => {
    if (offerUntil.current === null || powerUsed.current || finished.current) return;
    offerUntil.current = null;
    setOffer(false);
    powerUsed.current = true;
    powerOn.current = true;
    // Mega Heave is instant, so its effect only shows briefly.
    powerUntil.current = engine.heardTime() + (myCharacter === 'muscles' ? 1.5 : POWER_SECONDS);
    setPowerActive(true);
    setPowerBanner((b) => b + 1);
    setFlash((f) => f + 1);
    hypeSide(mySide);
    engine.powerUp(engine.ctx.currentTime, 0.3);
    if (myCharacter === 'muscles') {
      moveTug(MEGA_HEAVE.tug);
      stats.current.score += MEGA_HEAVE.points;
      setScore(stats.current.score);
      setMyPose({ kind: 'strong', id: poseId.current++ });
    }
  }, [engine, myCharacter, mySide]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'KeyP') {
        activatePower();
        return;
      }
      if (e.code !== 'Space' && e.code !== 'Enter') return;
      e.preventDefault();
      tap(e.timeStamp);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tap, activatePower]);

  const timePct = (secondsLeft / ROUND_SECONDS) * 100;
  const mult = multiplier(combo);
  // Rope meter: 50% = middle, 0% = Team A (left) wins, 100% = Team B (right) wins.
  const meter = 50 + (mySide === 'A' ? -1 : 1) * tug * 50;

  return (
    <div
      className="round-bg relative flex h-full flex-col items-center gap-2 overflow-hidden px-3 py-3 touch-manipulation"
      onPointerDown={(e) => {
        e.preventDefault();
        tap(e.timeStamp);
      }}
    >
      {/* Scoreboard HUD */}
      <div className="w-full max-w-md">
        <div className="flex items-center gap-2">
          <span className="hud-pill flex-1 text-left text-lg" style={{ background: matchup.teamA.color }}>
            {mySide === 'A' ? '★ ' : ''}
            {matchup.teamA.name}
          </span>
          <div
            className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-[3px] border-navy bg-navy text-2xl"
            style={{ background: `conic-gradient(${team.color} ${timePct}%, #0d1530 0)` }}
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-navy">{secondsLeft}</span>
          </div>
          <span className="hud-pill flex-1 text-right text-lg" style={{ background: matchup.teamB.color }}>
            {matchup.teamB.name}
            {mySide === 'B' ? ' ★' : ''}
          </span>
        </div>
        <div className="relative mt-2 h-3 overflow-hidden rounded-full border-2 border-navy" style={{ background: `linear-gradient(90deg, ${matchup.teamA.color} 50%, ${matchup.teamB.color} 50%)` }}>
          <div
            className="absolute top-1/2 h-5 w-2 -translate-x-1/2 -translate-y-1/2 rounded-sm border-2 border-navy bg-white transition-[left] duration-300"
            style={{ left: `${meter}%` }}
          />
        </div>
      </div>

      {/* Arena with count-in / feedback on top */}
      <div className="relative w-full max-w-md">
        <Arena
          matchup={matchup}
          mySide={mySide}
          myCharacter={myCharacter}
          tug={tug}
          myPose={myPose}
          theirPose={theirPose}
          refPose={refPose}
          beat={beat}
          hypeA={hype.A}
          hypeB={hype.B}
          flash={flash}
          intro={intro}
          finale={finale}
          powerActive={powerActive}
        />
        {powerBanner > 0 && (
          <div
            key={`banner-${powerBanner}`}
            className="pop-up pointer-events-none absolute inset-x-2 top-[20%] z-30 text-center text-4xl text-yellow-300 outlined [-webkit-text-stroke:3px_#1B2A49] [animation-duration:1.6s]"
          >
            {info.power.emoji} {info.power.name.toUpperCase()}!
          </div>
        )}
        {countLabel && (
          <div
            key={countLabel}
            className={`pop-in pointer-events-none absolute inset-x-2 top-[30%] z-30 text-center text-white outlined [-webkit-text-stroke:3px_#1B2A49] ${
              countLabel.length > 6 ? 'text-4xl leading-tight' : 'text-6xl'
            }`}
          >
            {countLabel}
          </div>
        )}
        {feedback && !countLabel && !finale && (
          <div key={feedback.id} className="pop-up pointer-events-none absolute inset-x-0 top-[6%] z-30 text-center">
            <p
              className={`text-4xl outlined ${
                feedback.judgement === 'perfect'
                  ? 'text-teal'
                  : feedback.judgement === 'good'
                    ? 'text-orange'
                    : 'text-white'
              }`}
            >
              {FEEDBACK_TEXT[feedback.judgement]}
            </p>
            {feedback.points > 0 && <p className="text-lg text-white outlined">+{feedback.points}</p>}
            {feedback.judgement === 'miss' && Math.abs(feedback.offsetMs) < 300 && (
              <p className="font-sans text-base font-bold text-white">{feedback.offsetMs < 0 ? 'Too early' : 'Too late'}</p>
            )}
          </div>
        )}
        <div className="pointer-events-none absolute inset-x-2 bottom-2 z-30 flex justify-between text-lg text-white outlined">
          <span>{score.toLocaleString()} pts</span>
          <span style={{ color: team.color }}>
            {combo > 1 ? `${combo} combo` : ''} {mult > 1 ? `x${mult}` : ''}
          </span>
        </div>
      </div>

      {/* Beat target: small PULL button with a ring closing in on each beat */}
      <div className="relative w-full flex-1 min-h-[110px]">
        <div
          ref={targetRef}
          className="pull-btn absolute left-1/2 top-1/2 flex h-20 w-20 items-center justify-center rounded-full border-[5px] border-navy text-2xl text-white outlined transition-transform duration-75"
          style={{ background: team.color, transform: 'translate(-50%, -50%)' }}
        >
          PULL
        </div>
        <div
          ref={ringRef}
          className="pointer-events-none absolute left-1/2 top-1/2 h-20 w-20 rounded-full border-[5px]"
          style={{ borderColor: '#FFFFFF', opacity: 0 }}
        />
        {/* Power-up drop: tap within 2 seconds or it's gone */}
        {offer && (
          <button
            type="button"
            aria-label={`Use ${info.power.name}`}
            className="power-btn absolute right-[3%] top-1/2 z-40 flex h-24 w-24 flex-col items-center justify-center rounded-full"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              activatePower();
            }}
          >
            <span className="power-timer" />
            <span className="text-3xl leading-none">{info.power.emoji}</span>
            <span className="px-1 text-center text-[13px] leading-none text-navy">{info.power.name}</span>
            <span className="mt-0.5 font-sans text-[10px] font-black text-navy">TAP!</span>
          </button>
        )}
        {offer && (
          <p className="pointer-events-none absolute inset-x-0 top-1 text-center text-lg text-yellow-300 outlined">
            POWER-UP READY!
          </p>
        )}
      </div>
      <p className="text-center font-sans text-xs font-bold text-cream/70">Tap anywhere when the ring hits PULL</p>
    </div>
  );
};
