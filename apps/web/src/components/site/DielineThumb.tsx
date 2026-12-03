import { BoxTypeId, getBoxType } from "@/lib/boxTypes";
import { buildDieline } from "@/lib/dieline/boxes";
import { CREASE_COLOR, CUT_COLOR } from "@/lib/dieline/colors";

/** Small drawing of a box's dieline at its default size. Works on the server. */
export default function DielineThumb({ id, className = "" }: { id: BoxTypeId; className?: string }) {
  const d = buildDieline(id, getBoxType(id).defaults);
  const { minX, minY, width, height } = d.bounds;
  const pad = Math.max(width, height) * 0.06;
  return (
    <svg
      viewBox={`${minX - pad} ${minY - pad} ${width + pad * 2} ${height + pad * 2}`}
      className={className}
      role="img"
      aria-label={`${getBoxType(id).name} dieline`}
    >
      <g fill="none" strokeLinejoin="round">
        {d.cut.map((line, i) => (
          <polyline key={i} points={line.map((p) => p.join(",")).join(" ")} stroke={CUT_COLOR} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
        ))}
        {d.crease.map(([a, b], i) => (
          <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={CREASE_COLOR} strokeWidth={1.2} strokeDasharray="4 3" vectorEffect="non-scaling-stroke" />
        ))}
      </g>
    </svg>
  );
}
