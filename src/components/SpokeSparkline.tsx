import { Language } from '../types/ratha';

interface SpokeSparklineProps {
  values: number[];
  color: string;
  label: string;
  language: Language;
}

export function SpokeSparkline({ values, color, label, language }: SpokeSparklineProps) {
  const isHi = language === 'hi';
  // Chronological order (oldest -> latest). If only 1 snapshot exists, draw a calm level baseline to latest point.
  const series = values.length >= 2 ? values : values.length === 1 ? [values[0], values[0]] : [0, 0];

  const width = 92;
  const height = 28;
  const padX = 5;
  const padY = 4;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const points = series.map((raw, idx) => {
    const val = Math.max(0, Math.min(100, Math.round(raw)));
    const x = padX + (series.length > 1 ? (idx / (series.length - 1)) * plotW : plotW);
    const y = padY + plotH - (val / 100) * plotH;
    return { x, y, val };
  });

  const polyline = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const last = points[points.length - 1];
  const first = points[0];
  const delta = last.val - first.val;

  const ariaSummary = isHi
    ? `${label} ट्रेंड: ${first.val} से ${last.val} (${delta >= 0 ? `+${delta}` : delta} अंक)`
    : `${label} score trend: ${first.val} to ${last.val} (${delta >= 0 ? `+${delta}` : delta} pts)`;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="shrink-0 overflow-visible"
      role="img"
      aria-label={ariaSummary}
    >
      {/* Midline reference at 50 */}
      <line
        x1={padX}
        y1={padY + plotH / 2}
        x2={width - padX}
        y2={padY + plotH / 2}
        stroke="#E4DAC9"
        strokeWidth="1"
        strokeDasharray="2 2"
      />
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={polyline}
      />
      <circle cx={last.x} cy={last.y} r="3.2" fill={color} />
    </svg>
  );
}
