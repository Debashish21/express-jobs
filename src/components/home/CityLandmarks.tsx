import type { CSSProperties, ReactNode } from "react";
import type { IndiaCity } from "@/types/portal";

/**
 * Line-art landmarks, one per city, all on the same 200×120 stage with the ground at y=112.
 * Drawn with currentColor; `mass` shapes get a soft tint so each landmark reads at a glance.
 * Every stroke carries pathLength=1 so `.trace` can draw it in when the section scrolls into view.
 */

const GROUND = 112;

function P({ d, mass = false, faint = false, i = 0 }: { d: string; mass?: boolean; faint?: boolean; i?: number }) {
  return (
    <path
      d={d}
      pathLength={1}
      className={`trace ${mass ? "fill-[var(--landmark-fill)]" : "fill-none"} ${faint ? "opacity-45" : ""}`}
      style={{ "--delay": `calc(var(--card-delay, 0ms) + ${i * 70}ms)` } as CSSProperties}
    />
  );
}

/** Hyderabad: Charminar. Four minarets (two in view), the great arch, the arcaded upper storey. */
function Charminar() {
  const minaret = (x: number, i: number) => (
    <g key={x}>
      <P i={i} mass d={`M${x - 5} ${GROUND} V40 H${x + 5} V${GROUND}`} />
      <P i={i + 1} d={`M${x - 7} 64 H${x + 7} M${x - 7} 46 H${x + 7}`} />
      <P i={i + 2} mass d={`M${x - 5} 40 Q${x - 5} 30 ${x} 26 Q${x + 5} 30 ${x + 5} 40`} />
      <P i={i + 3} d={`M${x} 26 V19`} />
    </g>
  );
  return (
    <>
      <P i={0} mass d="M67 112 V48 H133 V112" />
      <P i={1} d="M80 112 V88 Q80 72 100 66 Q120 72 120 88 V112" />
      <P i={2} d="M67 60 H133 M67 48 H133" />
      <P i={3} d="M74 60 V55 Q74 51 78 51 Q82 51 82 55 V60 M88 60 V55 Q88 51 92 51 Q96 51 96 55 V60 M104 60 V55 Q104 51 108 51 Q112 51 112 55 V60 M118 60 V55 Q118 51 122 51 Q126 51 126 55 V60" />
      {minaret(62, 2)}
      {minaret(138, 3)}
    </>
  );
}

/** Mumbai: Gateway of India, with the harbour in front. */
function Gateway() {
  const turret = (x: number, i: number) => (
    <g key={x}>
      <P i={i} mass d={`M${x - 5} 50 V38 H${x + 5} V50`} />
      <P i={i + 1} mass d={`M${x - 5} 38 Q${x} 28 ${x + 5} 38`} />
      <P i={i + 2} d={`M${x} 30 V25`} />
    </g>
  );
  return (
    <>
      <P i={0} mass d="M50 112 V50 H150 V112" />
      <P i={1} d="M46 50 H154 M50 57 H150" />
      <P i={2} d="M84 112 V78 Q84 62 100 58 Q116 62 116 78 V112" />
      <P i={3} d="M58 112 V93 Q58 85 66 83 Q74 85 74 93 V112 M126 112 V93 Q126 85 134 83 Q142 85 142 93 V112" />
      {turret(57, 3)}
      {turret(79, 4)}
      {turret(121, 4)}
      {turret(143, 5)}
      <P i={6} faint d="M24 117 q5 -3 10 0 t10 0 t10 0 t10 0 M136 117 q5 -3 10 0 t10 0 t10 0 t10 0" />
    </>
  );
}

/** Gurugram / NCR: India Gate, with Cyber City's glass towers behind. */
function IndiaGate() {
  return (
    <>
      <P i={0} faint d="M22 112 V72 H36 V112 M40 112 V50 H58 V112 M146 112 V40 H164 V112 M168 112 V64 H182 V112" />
      <P i={1} faint d="M44 60 H54 M44 70 H54 M44 80 H54 M150 52 H160 M150 62 H160 M150 72 H160" />
      <P i={2} mass d="M76 112 V34 H124 V112" />
      <P i={3} d="M88 112 V66 Q88 52 100 50 Q112 52 112 66 V112" />
      <P i={4} d="M72 34 H128 M76 42 H124" />
      <P i={5} mass d="M82 34 V26 H118 V34 M88 26 V20 H112 V26" />
      <P i={6} mass d="M92 20 Q100 11 108 20" />
    </>
  );
}

/** Bengaluru: Vidhana Soudha, with the garden city's trees either side. */
function VidhanaSoudha() {
  const tree = (x: number, i: number) => (
    <g key={x}>
      <P i={i} d={`M${x} ${GROUND} V96`} />
      <P i={i + 1} mass d={`M${x} 98 a10 10 0 1 1 0.01 0`} />
    </g>
  );
  return (
    <>
      <P i={0} mass d="M38 112 V74 H162 V112" />
      <P i={1} mass d="M78 74 V62 H122 V74" />
      <P i={2} d="M86 74 V104 M94 74 V104 M102 74 V104 M110 74 V104 M118 74 V104 M82 74 V104" />
      <P i={3} d="M78 104 H122 M74 108 H126" />
      <P i={4} mass d="M88 62 V50 H112 V62" />
      <P i={5} mass d="M86 50 C86 35 114 35 114 50" />
      <P i={6} d="M100 39 V30" />
      <P i={6} mass d="M43 74 V66 H55 V74 M145 74 V66 H157 V74" />
      <P i={7} mass d="M43 66 Q49 57 55 66 M145 66 Q151 57 157 66" />
      <P i={7} d="M46 82 V96 M52 82 V96 M58 82 V96 M142 82 V96 M148 82 V96 M154 82 V96" />
      {tree(20, 5)}
      {tree(180, 6)}
    </>
  );
}

/** Chennai: a temple gopuram, with the Marina lighthouse and the sea. */
function Gopuram() {
  return (
    <>
      <P i={0} mass d="M74 112 V96 L88 40 H112 L126 96 V112" />
      <P i={1} d="M75 96 H125 M77 84 H123 M80 72 H120 M83 60 H117 M85.5 50 H114.5" />
      <P i={2} mass d="M86 40 Q100 26 114 40" />
      <P i={3} d="M93 34 V28 M100 32 V25 M107 34 V28" />
      <P i={4} d="M94 112 V103 Q100 96 106 103 V112" />
      <P i={5} mass d="M150 112 L153 52 H159 L162 112" />
      <P i={6} mass d="M151 52 V44 H161 V52 M150 44 L156 37 L162 44" />
      <P i={7} faint d="M138 117 q5 -3 10 0 t10 0 t10 0 t10 0 t10 0" />
    </>
  );
}

/** Remote: a laptop on a desk, a plant and a mug. Work from anywhere. */
function RemoteDesk() {
  return (
    <>
      <P i={0} mass d="M68 98 V56 Q68 52 72 52 H128 Q132 52 132 56 V98" />
      <P i={1} d="M58 98 H142 L138 104 H62 Z" />
      <P i={2} d="M80 66 H108 M80 74 H118 M80 82 H100" />
      <P i={3} mass d="M38 104 L41 90 H53 L56 104 Z" />
      <P i={4} d="M47 90 C47 80 40 76 36 72 M47 90 C47 78 54 74 58 70 M47 90 V74" />
      <P i={5} mass d="M150 104 V88 H164 V104 Z" />
      <P i={5} d="M164 92 Q171 92 171 97 Q171 101 164 101" />
      <P i={6} faint d="M154 82 q2 -3 0 -6 M160 82 q2 -3 0 -6" />
      <P i={7} d="M24 104 H176" />
    </>
  );
}

const SCENES: Partial<Record<IndiaCity, () => ReactNode>> = {
  Hyderabad: Charminar,
  Mumbai: Gateway,
  "Gurugram / NCR": IndiaGate,
  Bengaluru: VidhanaSoudha,
  Chennai: Gopuram,
  "Remote (India)": RemoteDesk,
};

export function hasLandmark(city: IndiaCity) {
  return city in SCENES;
}

export function CityLandmark({ city, className = "", style }: { city: IndiaCity; className?: string; style?: CSSProperties }) {
  const Scene = SCENES[city];
  if (!Scene) return null;
  return (
    <svg
      viewBox="0 0 200 124"
      className={className}
      style={style}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {city !== "Remote (India)" && <P d={`M8 ${GROUND} H192`} />}
      <Scene />
    </svg>
  );
}
