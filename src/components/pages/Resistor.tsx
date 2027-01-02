import { BAND_HEX, type Band } from '@/lib/physics/resistor';
import { curvePath, type P2 } from '@/lib/render/ink';

const X = [118, 156, 194, 243];
const BODY: P2[] = [[98, 52], [103, 33], [120, 30], [136, 37], [180, 38], [224, 37], [240, 30], [257, 33], [262, 52], [257, 71], [240, 74], [224, 67], [180, 66], [136, 67], [120, 74], [103, 71]];
/** A four band resistor. With `says` every band carries its meaning. */
export function Resistor({ bands, says, by, name }: { bands: readonly Band[]; says?: readonly string[]; by?: string; name?: string }) {
  return (
    <svg viewBox={says ? '40 18 280 104' : '40 22 280 60'} role="img" aria-labelledby={by} aria-label={name} fill="none">
      <path className="line" d={`${curvePath([[44, 52], [70, 51], [98, 52]], 3, 0.45, false)}${curvePath([[262, 52], [290, 53], [316, 52]], 4, 0.45, false)}`} />
      <path className="body" d={curvePath(BODY, 40, 0.45, true)} />
      {bands.map((b, i) => { const end = i === 0 || i === 3; return <rect key={i} className="stripe" x={X[i] - 6} y={end ? 32 : 38} width="12" height={end ? 40 : 28} fill={BAND_HEX[b]} />; })}
      {says?.map((s, i) => <g key={i}><path className="lead-line" d={`M${X[i]} 80V94`} /><text x={X[i]} y="111" textAnchor="middle">{s}</text></g>)}
    </svg>
  );
}
