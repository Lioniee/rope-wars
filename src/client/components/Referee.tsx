// Front-facing referee in a striped shirt. Poses: idle, whistle (blowing),
// point-left / point-right (signalling the leading team).

const NAVY = '#1B2A49';

export type RefPose = 'idle' | 'whistle' | 'point-left' | 'point-right';

const Arm = ({ d }: { d: string }) => (
  <>
    <path d={d} stroke={NAVY} strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    <path d={d} stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
  </>
);

const ARMS: Record<RefPose, [string, string]> = {
  idle: ['M20 44 L14 60 L16 74', 'M40 44 L46 60 L44 74'],
  whistle: ['M20 44 L14 60 L16 74', 'M40 44 L44 36 L33 27'],
  'point-left': ['M20 44 L8 38 L-2 32', 'M40 44 L46 60 L44 74'],
  'point-right': ['M20 44 L14 60 L16 74', 'M40 44 L52 38 L62 32'],
};

export const Referee = ({ pose, className }: { pose: RefPose; className?: string }) => {
  const [left, right] = ARMS[pose];
  return (
    <svg viewBox="-6 0 72 120" className={className} aria-hidden="true">
      <defs>
        <pattern id="ref-stripes" width="8" height="8" patternUnits="userSpaceOnUse">
          <rect width="8" height="8" fill="#FFFFFF" />
          <rect width="4" height="8" fill="#1B2A49" />
        </pattern>
      </defs>
      {/* legs */}
      <path d="M24 80 L22 112" stroke={NAVY} strokeWidth="10" strokeLinecap="round" />
      <path d="M36 80 L38 112" stroke={NAVY} strokeWidth="10" strokeLinecap="round" />
      <ellipse cx="20" cy="114" rx="7" ry="4" fill={NAVY} />
      <ellipse cx="40" cy="114" rx="7" ry="4" fill={NAVY} />
      <Arm d={left} />
      <Arm d={right} />
      {/* striped shirt */}
      <rect x="16" y="38" width="28" height="46" rx="8" fill="url(#ref-stripes)" stroke={NAVY} strokeWidth="3.5" />
      {/* head */}
      <circle cx="30" cy="24" r="13" fill="#B97A44" stroke={NAVY} strokeWidth="3.5" />
      <path d="M17 20 Q30 6 43 20 Z" fill={NAVY} />
      <circle cx="25" cy="24" r="2" fill={NAVY} />
      <circle cx="35" cy="24" r="2" fill={NAVY} />
      {pose === 'whistle' ? (
        <rect x="29" y="28" width="9" height="5" rx="2" fill="#F2C230" stroke={NAVY} strokeWidth="2" />
      ) : (
        <path d="M25 30 Q30 33 35 30" stroke={NAVY} strokeWidth="2.5" fill="none" strokeLinecap="round" />
      )}
    </svg>
  );
};
