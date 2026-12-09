import type { Matchup, TeamSide } from '../../shared/api';
import { CHARACTERS, characterInfo, type CharacterId } from '../../shared/characters';
import { Character, type CharacterPose } from './Character';
import { Referee, type RefPose } from './Referee';

export type PoseKind = 'idle' | 'heave' | 'strong' | 'stumble';
export type Pose = { kind: PoseKind; id: number };
/** Entrance before the round: your fighter powers up outside the ring, the teams march in, the crowd erupts. */
export type IntroPhase = 'power' | 'walk' | 'hype' | null;
/** End of round: winners celebrate, losers each react differently. */
export type Reaction = 'cheer' | 'wail' | 'pound' | 'roll';
const REACTION_POSE: Record<Reaction, CharacterPose> = { cheer: 'cheer', wail: 'head', pound: 'down', roll: 'down' };
const LOSER_REACTIONS: Reaction[] = ['wail', 'pound', 'roll'];
const LOSER_BUBBLES = ['😭', '😤', '😵'];

type Props = {
  matchup: Matchup;
  mySide: TeamSide;
  myCharacter: CharacterId;
  /** -1..1: how far the rope has been dragged toward MY side this round. */
  tug: number;
  myPose: Pose;
  theirPose: Pose;
  refPose: RefPose;
  /** Increments on every beat: pulses the ring lights and bounces the crowd. */
  beat: number;
  /** Increments when that side's fans should jump. */
  hypeA: number;
  hypeB: number;
  /** Increments on a PERFECT tap: flashes the spotlights. */
  flash: number;
  intro: IntroPhase;
  /** Which team won this round (set after the final whistle). */
  finale: TeamSide | null;
  /** True while your puller's power-up is running. */
  powerActive: boolean;
};

// Stage art (public/art) is 1792×2240 (4:5). Positions below are % of the stage,
// measured from arena_bg.jpg: mat back edge y≈59%, mat front edge y≈75%.
const BG = '/art/arena_bg.jpg';
const LIGHTS = '/art/stage_lights.png';

const HAND_X = 106 / 120; // where the hands sit in the Character art
const CHAR_W = 21; // % of stage width (= % of stage height, thanks to the 4:5 box)
const FEET_Y = 74; // % from top: where pullers stand on the mat
const HAND_Y = FEET_Y - CHAR_W * (70 / 150); // rope height
const GRIPS = [46, 37, 28];

const crews = (mine: CharacterId) => {
  const others = CHARACTERS.map((c) => c.id).filter((id) => id !== mine);
  return { mates: [mine, others[0]!, others[1]!], rivals: [others[2]!, others[3]!, others[4]!] };
};

type PullerProps = {
  id: CharacterId;
  shirt: string;
  side: TeamSide;
  slot: number;
  pose: Pose;
  isMe: boolean;
  reaction: Reaction | null;
};

/** Left edge (% of stage) of a puller standing at its grip on the rope. */
const pullerLeft = (side: TeamSide, slot: number) => {
  const grip = GRIPS[slot] ?? 28;
  return side === 'A' ? grip - HAND_X * CHAR_W : 100 - grip - (1 - HAND_X) * CHAR_W;
};

const Puller = ({ id, shirt, side, slot, pose, isMe, reaction }: PullerProps) => {
  const left = pullerLeft(side, slot);
  const motion = reaction ? `react-${reaction}` : `pose-${pose.kind}`;
  return (
    <div
      key={reaction ?? `${pose.kind}-${pose.id}`}
      className={`puller ${motion}${isMe ? ' is-me' : ''}`}
      data-side={side}
      style={{
        left: `${left}%`,
        width: `${CHAR_W}%`,
        bottom: `${100 - FEET_Y}%`,
        zIndex: 10 - slot,
        animationDelay: reaction === 'cheer' ? `${slot * 0.12}s` : undefined,
      }}
    >
      <span className="foot-shadow" />
      {isMe && <span className="you-tag">YOU</span>}
      {reaction && reaction !== 'cheer' && <span className="react-bubble">{LOSER_BUBBLES[slot]}</span>}
      <div className="walker">
        <div style={{ transform: side === 'B' ? 'scaleX(-1)' : undefined }}>
          <Character id={id} shirt={shirt} pose={reaction ? REACTION_POSE[reaction] : 'pull'} className="block h-auto w-full" />
        </div>
      </div>
    </div>
  );
};

/** Your fighter, powering up on the floor outside the ring, then climbing in to join the team. */
const Hero = ({ id, shirt, side, phase }: { id: CharacterId; shirt: string; side: TeamSide; phase: IntroPhase }) => {
  const outside = phase === 'power';
  const style = outside
    ? { left: '33%', width: '34%', bottom: '2%' }
    : { left: `${pullerLeft(side, 0)}%`, width: `${CHAR_W}%`, bottom: `${100 - FEET_Y}%` };
  return (
    <div className={`hero ${outside ? 'hero-power' : 'hero-walk'}`} style={{ ...style, color: shirt }}>
      {outside && (
        <>
          <span className="aura" />
          {SPARKS.map((sp, i) => (
            <span key={i} className="spark" style={{ left: `${sp.x}%`, animationDelay: `${sp.delay}s` }} />
          ))}
        </>
      )}
      <div className={outside ? 'hero-glow' : 'walker'}>
        <div style={{ transform: side === 'B' ? 'scaleX(-1)' : undefined }}>
          <Character id={id} shirt={shirt} className="block h-auto w-full" />
        </div>
      </div>
    </div>
  );
};

/** A copy of the background clipped to one half of the stands; it bounces and jumps. */
const Fans = ({ side, beat, hype }: { side: TeamSide; beat: number; hype: number }) => (
  <div className={`fans fans-${side}`} aria-hidden="true">
    <div key={`hype-${hype}`} className={hype > 0 ? 'fans-jump' : ''}>
      <div key={`beat-${beat}`} className={beat > 0 ? 'fans-bob' : ''}>
        <img src={BG} alt="" className="block w-full" draggable={false} />
      </div>
    </div>
    <div key={`glow-${hype}`} className={hype > 0 ? 'fans-glow' : ''} />
  </div>
);

const rand = (seed: number) => {
  const v = Math.sin(seed * 9301 + 49297) * 233280;
  return v - Math.floor(v);
};

const SPARKS = Array.from({ length: 12 }, (_, i) => ({ x: 8 + rand(i + 900) * 84, delay: rand(i + 950) * 0.9 }));

const CONFETTI = Array.from({ length: 28 }, (_, i) => ({
  x: rand(i + 1200) * 100,
  delay: rand(i + 1300) * 1.6,
  dur: 1.6 + rand(i + 1400) * 1.4,
  white: rand(i + 1500) > 0.6,
}));

const POWER_BITS = Array.from({ length: 7 }, (_, i) => ({ x: rand(i + 1600), delay: rand(i + 1700) * 1.2 }));

// Phone-camera flashes popping in the stands.
const FLASHES = Array.from({ length: 10 }, (_, i) => ({
  x: 3 + rand(i + 300) * 94,
  y: 20 + rand(i + 400) * 28,
  delay: rand(i + 500) * 4,
  dur: 2.2 + rand(i + 600) * 3,
}));

/** The full arena: your art, the crowd, referee and both teams pulling one rope. */
export const Arena = (props: Props) => {
  const { matchup, mySide, myCharacter, tug, myPose, theirPose, refPose, beat, hypeA, hypeB, flash, intro, finale, powerActive } =
    props;
  const reactionFor = (side: TeamSide, slot: number): Reaction | null =>
    finale === null ? null : finale === side ? 'cheer' : (LOSER_REACTIONS[slot] ?? 'wail');
  const power = characterInfo(myCharacter).power;
  const winColor = finale === 'A' ? matchup.teamA.color : matchup.teamB.color;
  const { mates, rivals } = crews(myCharacter);
    const myTeam = mySide === 'A' ? matchup.teamA : matchup.teamB;
  const theirTeam = mySide === 'A' ? matchup.teamB : matchup.teamA;
  // Team A is always on the left. Positive tug pulls toward my side.
  const shift = (mySide === 'A' ? -1 : 1) * Math.max(-1, Math.min(1, tug)) * 7;

  return (
    <div
      className={`stage relative w-full overflow-hidden rounded-2xl border-4 border-navy intro-${intro ?? 'live'}${
        finale ? ' finale' : ''
      }${powerActive ? ` powered power-${myCharacter}` : ''}`}
    >
      <img src={BG} alt="" className="absolute inset-0 h-full w-full" draggable={false} />

      <Fans side="A" beat={beat} hype={hypeA} />
      <Fans side="B" beat={beat} hype={hypeB} />
      {FLASHES.map((f, i) => (
        <span
          key={i}
          className="cam-flash"
          style={{ left: `${f.x}%`, top: `${f.y}%`, animationDelay: `${f.delay}s`, animationDuration: `${f.dur}s` }}
        />
      ))}

      {/* LED strip along the apron, pulsing with the beat */}
      <div key={`led-${beat}`} className="led-pulse" />

      {/* referee at the back of the mat, between the teams */}
      <div className="absolute left-1/2 w-[9.5%] -translate-x-1/2" style={{ bottom: '37.5%', zIndex: 1 }}>
        <span className="foot-shadow" />
        <Referee pose={refPose} className="block h-auto w-full" />
      </div>

      {/* both teams + rope slide together as the rope is won */}
      <div
        className="absolute inset-0 transition-transform duration-300 ease-out"
        style={{ transform: `translateX(${shift}%)`, zIndex: 2 }}
      >
        <div className="rope rope-line" style={{ top: `${HAND_Y - 0.8}%` }} />
        <div className="rope-ribbon" style={{ top: `${HAND_Y}%` }} />
        <div className="team team-A" data-me={mySide === 'A'}>
          {[0, 1, 2].map((slot) =>
            mySide === 'A' ? (
              <Puller key={`me-${slot}`} id={mates[slot]!} shirt={myTeam.color} side="A" slot={slot} pose={myPose} isMe={slot === 0} reaction={reactionFor('A', slot)} />
            ) : (
              <Puller key={`them-${slot}`} id={rivals[slot]!} shirt={theirTeam.color} side="A" slot={slot} pose={theirPose} isMe={false} reaction={reactionFor('A', slot)} />
            )
          )}
        </div>
        <div className="team team-B" data-me={mySide === 'B'}>
          {[0, 1, 2].map((slot) =>
            mySide === 'B' ? (
              <Puller key={`me-${slot}`} id={mates[slot]!} shirt={myTeam.color} side="B" slot={slot} pose={myPose} isMe={slot === 0} reaction={reactionFor('B', slot)} />
            ) : (
              <Puller key={`them-${slot}`} id={rivals[slot]!} shirt={theirTeam.color} side="B" slot={slot} pose={theirPose} isMe={false} reaction={reactionFor('B', slot)} />
            )
          )}
        </div>
      </div>

      {/* power-up effects: emoji rising from your team, zaps on the rivals, shield bubble */}
      {powerActive && (
        <div className="pointer-events-none absolute inset-0" style={{ zIndex: 16 }}>
          {POWER_BITS.map((b, i) => (
            <span
              key={i}
              className="power-bit"
              style={{ left: `${mySide === 'A' ? 8 + b.x * 38 : 54 + b.x * 38}%`, animationDelay: `${b.delay}s` }}
            >
              {power.emoji}
            </span>
          ))}
          {myCharacter === 'spark' &&
            GRIPS.map((grip, slot) => (
              <span
                key={slot}
                className="zap"
                style={{ left: `${mySide === 'A' ? 100 - grip - 6 : grip - 4}%`, animationDelay: `${slot * 0.15}s` }}
              >
                ⚡
              </span>
            ))}
          {myCharacter === 'bolt' && <div className="shield" style={{ left: mySide === 'A' ? '4%' : '52%' }} />}
        </div>
      )}

      {/* confetti in the winning team's colour */}
      {finale && (
        <div className="pointer-events-none absolute inset-0" style={{ zIndex: 19 }}>
          {CONFETTI.map((c, i) => (
            <span
              key={i}
              className="confetti"
              style={{
                left: `${c.x}%`,
                background: c.white ? '#FFF4DC' : winColor,
                animationDelay: `${c.delay}s`,
                animationDuration: `${c.dur}s`,
              }}
            />
          ))}
        </div>
      )}

      {(intro === 'power' || intro === 'walk') && <Hero id={myCharacter} shirt={myTeam.color} side={mySide} phase={intro} />}

      {/* spotlights on top, blended so black is see-through; during the hype they sweep and strobe */}
      <img src={LIGHTS} alt="" className="stage-lights" draggable={false} />
      {intro === 'hype' && (
        <>
          <img src={LIGHTS} alt="" className="stage-lights lights-roll" draggable={false} />
          <img src={LIGHTS} alt="" className="stage-lights lights-roll lights-roll-b" draggable={false} />
          <div className="strobe" />
        </>
      )}
      <img key={`flash-${flash}`} src={LIGHTS} alt="" className={flash > 0 ? 'stage-lights stage-flash' : 'hidden'} draggable={false} />
      <div className="vignette pointer-events-none absolute inset-0" />
    </div>
  );
};
