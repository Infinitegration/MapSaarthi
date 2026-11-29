import {
  Language,
  SPOKE_ORDER,
  SpokeKey,
  SpokesMap,
  WHEEL_COLORS,
  WheelKey,
} from '../types/ratha';
import { tCopy } from '../data/i18n';

interface RathaWheelSvgProps {
  spokes: SpokesMap;
  rathaScore: number;
  language: Language;
  selectedSpoke: SpokeKey;
  onSelectSpoke: (spoke: SpokeKey) => void;
}

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function describeArc(
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  endAngle: number
) {
  const start = polarToCartesian(cx, cy, radius, endAngle);
  const end = polarToCartesian(cx, cy, radius, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArcFlag} 0 ${end.x} ${end.y}`;
}

export function RathaWheelSvg({
  spokes,
  rathaScore,
  language,
  selectedSpoke,
  onSelectSpoke,
}: RathaWheelSvgProps) {
  const copy = tCopy(language);

  const cx = 240;
  const cy = 240;
  const hubRadius = 48;
  const maxSpokeRadius = 154;
  const rimRadius = 166;
  const labelRadius = 196;

  // Group outer arcs by wheel
  const wheelArcs: Array<{ wheel: WheelKey; start: number; end: number }> = [
    { wheel: 'found', start: -18, end: 108 },
    { wheel: 'chosen', start: 117, end: 243 },
    { wheel: 'contacted', start: 252, end: 333 },
  ];

  // Polygon connecting actual spoke endpoints for immediate shape balance visibility
  const polygonPoints = SPOKE_ORDER.map((meta) => {
    const score = Math.max(0, Math.min(100, spokes[meta.key] ?? 0));
    const len = hubRadius + 8 + ((maxSpokeRadius - hubRadius - 8) * score) / 100;
    const pt = polarToCartesian(cx, cy, len, meta.angleDeg);
    return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
  }).join(' ');

  return (
    <div className="w-full max-w-[480px] mx-auto select-none">
      <svg
        viewBox="-56 -16 592 512"
        className="w-full h-auto"
        role="img"
        aria-label={`${copy.rathaScore}: ${rathaScore} ${copy.outOf100}`}
      >
        <defs>
          <radialGradient id="rathaHubGrad" cx="40%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#F5AD3B" />
            <stop offset="100%" stopColor="#DF7C12" />
          </radialGradient>
        </defs>

        {/* Subtle Sandstone Inner Wheel Disc */}
        <circle cx={cx} cy={cy} r={maxSpokeRadius} fill="#FCF9F4" stroke="#E4DAC9" strokeWidth="1.5" />

        {/* Concentric Score Reference Rings (25, 50, 75) */}
        {[25, 50, 75].map((pct) => {
          const r = hubRadius + 8 + ((maxSpokeRadius - hubRadius - 8) * pct) / 100;
          return (
            <circle
              key={pct}
              cx={cx}
              cy={cy}
              r={r}
              fill="none"
              stroke="#E4DAC9"
              strokeWidth="1"
              strokeDasharray="3 4"
            />
          );
        })}

        {/* Outer Chariot Rim Arcs coloured per Wheel (Found, Chosen, Contacted) */}
        {wheelArcs.map((arc) => (
          <path
            key={arc.wheel}
            d={describeArc(cx, cy, rimRadius, arc.start, arc.end)}
            fill="none"
            stroke={WHEEL_COLORS[arc.wheel].hex}
            strokeWidth="6"
            strokeLinecap="round"
            opacity="0.88"
          />
        ))}

        {/* Soft Filled Web connecting the 8 spoke tips */}
        <polygon
          points={polygonPoints}
          fill="#E68A1E"
          fillOpacity="0.11"
          stroke="#A84906"
          strokeOpacity="0.4"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />

        {/* The 8 Spokes */}
        {SPOKE_ORDER.map((meta) => {
          const score = Math.max(0, Math.min(100, spokes[meta.key] ?? 0));
          const isSelected = selectedSpoke === meta.key;
          const color = WHEEL_COLORS[meta.wheel].hex;

          const startPt = polarToCartesian(cx, cy, hubRadius + 2, meta.angleDeg);
          const fullEndPt = polarToCartesian(cx, cy, maxSpokeRadius, meta.angleDeg);
          const scoreRadius = hubRadius + 8 + ((maxSpokeRadius - hubRadius - 8) * score) / 100;
          const scoreEndPt = polarToCartesian(cx, cy, scoreRadius, meta.angleDeg);
          const labelPt = polarToCartesian(cx, cy, labelRadius, meta.angleDeg);

          // Align labels naturally around the circle so nothing clips
          let textAnchor: 'start' | 'middle' | 'end' = 'middle';
          if (meta.angleDeg > 15 && meta.angleDeg < 165) textAnchor = 'start';
          if (meta.angleDeg > 195 && meta.angleDeg < 345) textAnchor = 'end';

          // Slight vertical nudge for top & bottom labels
          let dyLabel = 0;
          if (meta.angleDeg === 0) dyLabel = -8;
          if (meta.angleDeg === 180) dyLabel = 10;

          const spokeLabel = copy.spokes[meta.key].label;

          return (
            <g
              key={meta.key}
              onClick={() => onSelectSpoke(meta.key)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectSpoke(meta.key);
                }
              }}
              role="button"
              tabIndex={0}
              aria-pressed={isSelected}
              aria-label={`${copy.spokes[meta.key].full}: ${score} ${copy.outOf100}`}
              className="cursor-pointer focus:outline-none group"
            >
              {/* Invisible generous hit wedge line for easy mobile touch */}
              <line
                x1={startPt.x}
                y1={startPt.y}
                x2={labelPt.x}
                y2={labelPt.y}
                stroke="transparent"
                strokeWidth="32"
              />

              {/* Full potential spoke track (shows remaining room to 100) */}
              <line
                x1={startPt.x}
                y1={startPt.y}
                x2={fullEndPt.x}
                y2={fullEndPt.y}
                stroke="#E4DAC9"
                strokeWidth={isSelected ? '5' : '3'}
                strokeLinecap="round"
              />

              {/* Actual score spoke shaft (length = score!) */}
              <line
                x1={startPt.x}
                y1={startPt.y}
                x2={scoreEndPt.x}
                y2={scoreEndPt.y}
                stroke={color}
                strokeWidth={isSelected ? '8' : '6'}
                strokeLinecap="round"
                className="transition-all duration-200"
              />

              {/* Tip node at exact spoke length */}
              <circle
                cx={scoreEndPt.x}
                cy={scoreEndPt.y}
                r={isSelected ? 8.5 : 6}
                fill={isSelected ? '#FCF9F4' : color}
                stroke={color}
                strokeWidth={isSelected ? 3.5 : 2}
                className="transition-all duration-200"
              />

              {/* Outer Spoke Name + Explicit Numeric Score */}
              <text
                x={labelPt.x}
                y={labelPt.y + dyLabel}
                textAnchor={textAnchor}
                className="tabular-nums transition-colors"
                fill={isSelected ? '#151C33' : '#1C2541'}
                fontSize={isSelected ? '13.5' : '12.5'}
                fontWeight={isSelected ? '700' : '600'}
              >
                {spokeLabel}
              </text>
              <text
                x={labelPt.x}
                y={labelPt.y + dyLabel + 16}
                textAnchor={textAnchor}
                className="tabular-nums"
                fill={color}
                fontSize="12.5"
                fontWeight="700"
              >
                {score}/100
              </text>
            </g>
          );
        })}

        {/* Central Marigold Chariot Hub */}
        <circle
          cx={cx}
          cy={cy}
          r={hubRadius + 5}
          fill="#FCF9F4"
          stroke="#A84906"
          strokeWidth="2"
        />
        <circle
          cx={cx}
          cy={cy}
          r={hubRadius}
          fill="url(#rathaHubGrad)"
          stroke="#A84906"
          strokeWidth="1.5"
        />
        <text
          x={cx}
          y={cy + 6}
          textAnchor="middle"
          fill="#151C33"
          fontSize="34"
          fontWeight="700"
          className="font-display tabular-nums"
        >
          {rathaScore}
        </text>
        <text
          x={cx}
          y={cy + 24}
          textAnchor="middle"
          fill="#1C2541"
          fontSize="10.5"
          fontWeight="600"
        >
          {copy.rathaScore}
        </text>
      </svg>
    </div>
  );
}
