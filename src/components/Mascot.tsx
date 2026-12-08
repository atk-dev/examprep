import { useId } from 'react';

/**
 * น้องเขียว — the app's mascot, an original green frog drawn in SVG (no image files).
 * happy: right answers and welcome · cheer: finished a lesson · think: wrong answers, things to review.
 */
export type Mood = 'happy' | 'cheer' | 'think';

const G = '#84cc16';
const D = '#4d7c0f';
const C = '#ecfccb';
const E = '#e7e5c8';
const INK = '#1c1917';

function Hand({ x, y, rot = 0 }: { x: number; y: number; rot?: number }) {
  return (
    <g transform={`rotate(${rot} ${x} ${y})`} fill={G}>
      <circle cx={x} cy={y} r="8" />
      <circle cx={x - 8} cy={y + 6} r="4.6" />
      <circle cx={x} cy={y + 10} r="4.6" />
      <circle cx={x + 8} cy={y + 6} r="4.6" />
    </g>
  );
}
function Foot({ x, y }: { x: number; y: number }) {
  return (
    <g fill={G}>
      <ellipse cx={x} cy={y} rx="15" ry="6" />
      {[-13, -4.5, 4.5, 13].map((dx) => <circle key={dx} cx={x + dx} cy={y + 4} r="5.6" />)}
    </g>
  );
}
const Arm = ({ d, x, y, rot }: { d: string; x: number; y: number; rot?: number }) => (
  <>
    <path d={d} stroke={G} strokeWidth="15" fill="none" strokeLinecap="round" />
    <Hand x={x} y={y} rot={rot} />
  </>
);

function Eye({ cx, clip, pupil = [0, 0], lid = 0.5, tilt = 0, closed = false }: { cx: number; clip: string; pupil?: [number, number]; lid?: number; tilt?: number; closed?: boolean }) {
  if (closed) {
    return (
      <>
        <circle cx={cx} cy="46" r="23" fill={G} />
        <path d={`M${cx - 12} 54 Q${cx} 38 ${cx + 12} 54`} stroke={INK} strokeWidth="4.5" fill="none" strokeLinecap="round" />
      </>
    );
  }
  const top = 50 - 16 + lid * 32;
  return (
    <>
      <circle cx={cx} cy="46" r="23" fill={G} />
      <circle cx={cx} cy="50" r="16" fill={E} />
      <circle cx={cx + pupil[0]} cy={50 + pupil[1]} r="9" fill={INK} />
      <circle cx={cx + pupil[0] - 3} cy={50 + pupil[1] - 3} r="3" fill="#fff" />
      <path d={`M${cx - 17} ${top + 4 + tilt} Q${cx} ${top - 6} ${cx + 17} ${top + 4 - tilt} L${cx + 17} 30 L${cx - 17} 30 Z`}
        fill={G} stroke={D} strokeWidth="2.5" strokeLinejoin="round" clipPath={`url(#${clip})`} />
    </>
  );
}

export default function Mascot({ mood = 'happy', size = 120, className = '', label }: {
  mood?: Mood;
  size?: number;
  className?: string;
  /** Screen-reader text; leave out when the mood is only decoration. */
  label?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const l = `${uid}l`;
  const r = `${uid}r`;
  return (
    <svg viewBox="0 0 200 270" width={size} height={(size * 270) / 200} className={className}
      role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} focusable="false">
      <defs>
        <clipPath id={l}><circle cx="72" cy="50" r="16" /></clipPath>
        <clipPath id={r}><circle cx="128" cy="50" r="16" /></clipPath>
      </defs>
      <ellipse cx="100" cy="262" rx="62" ry="6" fill="#d9f99d" />
      <path d="M80 200 C44 214 12 202 18 170" stroke={G} strokeWidth="17" fill="none" strokeLinecap="round" />
      <path d="M86 196 L80 240" stroke={G} strokeWidth="19" strokeLinecap="round" />
      <Foot x={78} y={250} />
      <path d="M114 196 L122 238" stroke={G} strokeWidth="19" strokeLinecap="round" />
      <Foot x={126} y={250} />
      <ellipse cx="100" cy="152" rx="50" ry="54" fill={G} />
      <ellipse cx="100" cy="156" rx="34" ry="44" fill={C} />
      {[130, 148, 166, 184].map((y) => <path key={y} d={`M86 ${y} H114`} stroke="#65a30d" strokeWidth="2" strokeLinecap="round" />)}

      {mood === 'cheer' ? (
        <>
          <Arm d="M58 126 C34 116 26 90 28 66" x={28} y={56} rot={180} />
          <Arm d="M142 126 C166 116 174 90 172 66" x={172} y={56} rot={180} />
        </>
      ) : (
        <>
          <Arm d="M58 128 C36 146 34 170 42 188" x={42} y={192} />
          {mood === 'think'
            ? <Arm d="M142 130 C170 134 158 110 128 110" x={124} y={108} rot={90} />
            : <Arm d="M142 128 C164 146 166 168 158 186" x={158} y={190} />}
        </>
      )}

      <ellipse cx="100" cy="82" rx="54" ry="40" fill={G} />
      <ellipse cx="100" cy="96" rx="38" ry="24" fill={C} />
      <circle cx="100" cy="66" r="2.6" fill="#3b82f6" />

      {mood === 'happy' && (
        <>
          <Eye cx={72} clip={l} pupil={[1, 1]} lid={0.32} tilt={2} />
          <Eye cx={128} clip={r} pupil={[1, 1]} lid={0.32} tilt={-2} />
          <path d="M82 99 Q100 112 118 99" stroke={D} strokeWidth="3" fill="none" strokeLinecap="round" />
        </>
      )}
      {mood === 'cheer' && (
        <>
          <Eye cx={72} clip={l} closed />
          <Eye cx={128} clip={r} closed />
          <path d="M80 97 Q100 124 120 97 Z" fill="#9f1239" stroke={D} strokeWidth="2.5" strokeLinejoin="round" />
          <ellipse cx="100" cy="109" rx="9" ry="4.5" fill="#fb7185" />
          <g fill="#fbbf24"><path d="M22 24l4 10 10 4-10 4-4 10-4-10-10-4 10-4z" /><path d="M176 20l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" /></g>
          <circle cx="60" cy="14" r="4" fill="#f472b6" /><circle cx="142" cy="10" r="4" fill="#38bdf8" />
        </>
      )}
      {mood === 'think' && (
        <>
          <Eye cx={72} clip={l} pupil={[5, -5]} lid={0.5} tilt={4} />
          <Eye cx={128} clip={r} pupil={[5, -5]} lid={0.28} tilt={-4} />
          <path d="M86 102 Q94 97 102 102 Q110 107 116 100" stroke={D} strokeWidth="3" fill="none" strokeLinecap="round" />
          <circle cx="170" cy="34" r="22" fill="#fff" stroke="#bef264" strokeWidth="3" />
          <circle cx="148" cy="58" r="5" fill="#fff" stroke="#bef264" strokeWidth="2" />
          <text x="170" y="44" fontSize="28" fontWeight="800" textAnchor="middle" fill="#65a30d">?</text>
        </>
      )}
    </svg>
  );
}
