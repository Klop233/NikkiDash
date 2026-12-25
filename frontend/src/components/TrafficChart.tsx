import { formatBytes } from '../utils/format';

export interface TrafficSample {
  ts: number;
  up: number;
  down: number;
}

export function TrafficChart({ samples, message }: { samples: TrafficSample[]; message?: string }) {
  const peak = samples.reduce((max, point) => Math.max(max, point.up, point.down), 0);
  const first = samples[0];
  const last = samples[samples.length - 1];
  const span = last && first ? last.ts - first.ts : 0;
  const line = (key: 'down' | 'up') => samples.map((point) => {
    const x = (point.ts - first.ts) * 600 / span;
    const y = 120 - point[key] * 112 / Math.max(1, peak);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
  const time = (ts: number) => new Date(ts).toTimeString().slice(0, 8);

  return (
    <div class="traffic-chart">
      <svg viewBox="0 0 600 124" preserveAspectRatio="none" aria-label="实时速率趋势图" role="img">
        {[8, 36, 64, 92, 120].map((y) => (
          <line key={y} x1="0" x2="600" y1={y} y2={y} stroke="var(--border)" stroke-dasharray={y === 120 ? 'none' : '4 4'} />
        ))}
        {!message && span > 0 && (['down', 'up'] as const).map((key) => {
          const points = line(key);
          return (
            <g key={key} class={`traffic-${key}`}>
              <defs>
                <linearGradient id={`nd-${key}`} x2="0" y2="1">
                  <stop stop-color="currentColor" stop-opacity=".24" />
                  <stop offset="100%" stop-color="currentColor" stop-opacity=".02" />
                </linearGradient>
              </defs>
              <polygon fill={`url(#nd-${key})`} points={`0,120 ${points} 600,120`} />
              <polyline fill="none" stroke="currentColor" vector-effect="non-scaling-stroke"
                stroke-width="2.2" stroke-linejoin="round" points={points} />
            </g>
          );
        })}
      </svg>
      {message || span <= 0 ? (
        <span class="traffic-message">{message || '正在采集速率数据…'}</span>
      ) : (
        <div class="row-between">
          <span>{time(first.ts)}</span>
          <span>峰值 {formatBytes(peak, true)}</span>
          <span>{time(last.ts)}</span>
        </div>
      )}
    </div>
  );
}
