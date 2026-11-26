/**
 * A flat, top-down quadcopter for the robotics section: ink body and arms, light-blue rotors that
 * turn slowly (still for people who prefer reduced motion). Decorative.
 */
export function DroneArt() {
  const rotors = [
    [70, 70],
    [250, 70],
    [70, 250],
    [250, 250],
  ];
  return (
    <svg className="drone-art" viewBox="0 0 320 320" aria-hidden="true">
      {/* Arms */}
      <path d="M70 70 L250 250 M250 70 L70 250" stroke="#04121f" strokeWidth="18" strokeLinecap="round" />
      {rotors.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="52" fill="#ffffff" opacity="0.55" />
          <g className={`drone-rotor${i % 2 ? " rev" : ""}`} style={{ transformOrigin: `${x}px ${y}px` }}>
            <rect x={x - 46} y={y - 6} width="92" height="12" rx="6" fill="#04121f" />
            <rect x={x - 6} y={y - 46} width="12" height="92" rx="6" fill="#04121f" opacity="0.35" />
          </g>
          <circle cx={x} cy={y} r="11" fill="#04121f" />
        </g>
      ))}
      {/* Body with the Orvyn mark */}
      <rect x="112" y="112" width="96" height="96" rx="30" fill="#04121f" />
      <g transform="translate(128 128)">
        <path d="M50.5 21.5A21 21 0 1 1 38.4 12.0" stroke="#ffffff" strokeWidth="7" strokeLinecap="round" fill="none" />
        <circle cx="32" cy="32" r="6.5" fill="#ffffff" />
        <circle cx="47" cy="14.5" r="5.2" fill="#8bc8ff" />
      </g>
    </svg>
  );
}
