import type { CharacterId } from '../../shared/characters';

// Side-view cartoon puller, facing right, hands on the rope at (106, 80) in a
// 120×150 box. Thick navy outlines to match the game's style.

const NAVY = '#1B2A49';
const PANTS = '#2E3E63';

type Look = {
  skin: string;
  /** Thicker arms for the strongman. */
  arm: number;
};

const LOOKS: Record<CharacterId, Look> = {
  spark: { skin: '#8D5524', arm: 10 },
  chef: { skin: '#C68642', arm: 10 },
  gele: { skin: '#5C3A21', arm: 10 },
  muscles: { skin: '#A0662E', arm: 15 },
  bolt: { skin: '#B8C4D6', arm: 10 },
  kitty: { skin: '#F4A259', arm: 10 },
};

/** A limb: navy outline stroke under a coloured stroke. */
const Limb = ({ d, color, width }: { d: string; color: string; width: number }) => (
  <>
    <path d={d} stroke={NAVY} strokeWidth={width + 7} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    <path d={d} stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" fill="none" />
  </>
);

/** pull: hands on the rope. cheer: arms up. head: hands on head (despair). down: arms slumped. */
export type CharacterPose = 'pull' | 'cheer' | 'head' | 'down';

// Arm paths and hand positions for each pose.
const ARMS: Record<CharacterPose, { back: string; front: string; hands: [number, number][] }> = {
  pull: { back: 'M48 68 L78 78 L102 84', front: 'M52 72 L80 76 L106 80', hands: [[105, 80]] },
  cheer: { back: 'M48 68 L42 46 L50 24', front: 'M52 72 L70 50 L80 28', hands: [[50, 22], [80, 26]] },
  head: { back: 'M48 68 L22 58 L26 32', front: 'M52 72 L64 52 L48 30', hands: [[26, 30], [48, 28]] },
  down: { back: 'M48 68 L56 92 L62 112', front: 'M52 72 L66 96 L74 114', hands: [[62, 113], [74, 115]] },
};

const Head = ({ id, skin, sad }: { id: CharacterId; skin: string; sad: boolean }) => {
  if (id === 'bolt') {
    return (
      <g>
        <line x1="48" y1="20" x2="48" y2="8" stroke={NAVY} strokeWidth="4" />
        <circle cx="48" cy="7" r="5" fill="#F28C28" stroke={NAVY} strokeWidth="3.5" />
        <rect x="28" y="20" width="40" height="36" rx="9" fill={skin} stroke={NAVY} strokeWidth="4.5" />
        <rect x="46" y="30" width="18" height="10" rx="5" fill="#1F9E9A" stroke={NAVY} strokeWidth="3" />
        <circle cx="58" cy="35" r="2.6" fill="#E9FFFE" />
        <rect x="48" y="45" width="14" height="4" rx="2" fill={NAVY} />
      </g>
    );
  }
  return (
    <g>
      {id === 'kitty' && (
        <>
          <path d="M30 30 L28 12 L42 22 Z" fill={skin} stroke={NAVY} strokeWidth="4" strokeLinejoin="round" />
          <path d="M52 20 L62 8 L64 26 Z" fill={skin} stroke={NAVY} strokeWidth="4" strokeLinejoin="round" />
        </>
      )}
      {id === 'gele' && (
        <path
          d="M24 34 C20 10 44 0 64 12 C76 18 74 30 66 32 C56 22 40 22 24 34 Z"
          fill="#7B3FA0"
          stroke={NAVY}
          strokeWidth="4"
          strokeLinejoin="round"
        />
      )}
      <circle cx="47" cy="40" r="19" fill={skin} stroke={NAVY} strokeWidth="4.5" />
      {/* Face looks right, toward the rope */}
      <circle cx="56" cy="37" r="3.4" fill={NAVY} />
      <path d="M50 30 L61 32" stroke={NAVY} strokeWidth="3.5" strokeLinecap="round" />
      {sad ? (
        <path d="M51 50 Q56 44 62 49" stroke={NAVY} strokeWidth="3.5" strokeLinecap="round" fill="none" />
      ) : (
        <path d="M51 48 Q57 51 62 46" stroke={NAVY} strokeWidth="3.5" strokeLinecap="round" fill="none" />
      )}
      {sad && <path d="M54 41 Q52 47 54 50" stroke="#5FC8F0" strokeWidth="3" strokeLinecap="round" fill="none" />}
      {id === 'spark' && (
        <>
          <path d="M30 30 L28 18 L36 25 L38 14 L44 24 L50 14 L52 24 L60 18 L58 28 Z" fill={NAVY} />
          <path d="M28 33 Q47 25 66 33" stroke="#F28C28" strokeWidth="6" fill="none" strokeLinecap="round" />
        </>
      )}
      {id === 'chef' && (
        <g stroke={NAVY} strokeWidth="4" strokeLinejoin="round">
          <rect x="31" y="15" width="30" height="10" rx="3" fill="#FFFFFF" />
          <path d="M30 17 C22 6 34 -4 42 4 C46 -4 58 -2 58 6 C68 4 70 14 62 17 Z" fill="#FFFFFF" />
        </g>
      )}
      {id === 'gele' && (
        <path d="M30 26 Q46 18 64 26" stroke="#F2C230" strokeWidth="4" fill="none" strokeLinecap="round" />
      )}
      {id === 'muscles' && (
        <path d="M50 44 Q55 42 60 44" stroke={NAVY} strokeWidth="4" strokeLinecap="round" fill="none" />
      )}
      {id === 'kitty' && (
        <g stroke={NAVY} strokeWidth="2" strokeLinecap="round">
          <line x1="58" y1="44" x2="70" y2="41" />
          <line x1="58" y1="47" x2="70" y2="48" />
          <circle cx="60" cy="42" r="2.2" fill="#E8577A" stroke="none" />
        </g>
      )}
    </g>
  );
};

type Props = {
  id: CharacterId;
  /** Shirt colour (team colour). */
  shirt: string;
  className?: string;
  pose?: CharacterPose;
};

export const Character = ({ id, shirt, className, pose = 'pull' }: Props) => {
  const { skin, arm } = LOOKS[id];
  const arms = ARMS[pose];
  const sad = pose === 'head' || pose === 'down';
  const sleeve = id === 'muscles' ? skin : shirt;
  const isBolt = id === 'bolt';
  return (
    <svg viewBox="0 0 120 150" className={className} aria-hidden="true">
      {/* back leg + arm (behind the body) */}
      <Limb d="M56 102 L50 124 L36 142" color={isBolt ? skin : PANTS} width={11} />
      <Limb d={arms.back} color={sleeve} width={arm} />
      <ellipse cx="33" cy="143" rx="12" ry="6" fill={NAVY} />
      {/* torso, leaning back hard */}
      <g transform="rotate(-30 58 84)">
        <rect
          x="40"
          y="60"
          width="36"
          height="48"
          rx="12"
          fill={isBolt ? skin : shirt}
          stroke={NAVY}
          strokeWidth="4.5"
        />
        {isBolt && <circle cx="58" cy="82" r="6" fill="#F28C28" stroke={NAVY} strokeWidth="3" />}
        {id === 'chef' && <path d="M54 64 L54 106" stroke="#FFFFFF" strokeWidth="5" />}
        {id === 'muscles' && <path d="M48 74 Q58 80 68 74" stroke={NAVY} strokeWidth="3" fill="none" />}
      </g>
      {/* front leg */}
      <Limb d="M64 102 L86 118 L98 142" color={isBolt ? skin : PANTS} width={12} />
      <ellipse cx="102" cy="143" rx="13" ry="6" fill={NAVY} />
      <g transform="translate(-11 6)">
        <Head id={id} skin={skin} sad={sad} />
      </g>
      {/* front arm + hands on the rope */}
      <Limb d={arms.front} color={sleeve} width={arm} />
      {arms.hands.map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="7" fill={skin} stroke={NAVY} strokeWidth="3.5" />
      ))}
    </svg>
  );
};
