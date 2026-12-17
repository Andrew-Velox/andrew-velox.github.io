// A tilted ring round the profile picture with a small craft flying it, in the same drawing as the loading screen's.
// It is drawn twice: behind the picture, and in front showing only the near half, so the craft goes round it.
const ORBIT = 'M200.4 34.1 A94 26 -16 0 1 19.6 85.9 A94 26 -16 0 1 200.4 34.1';

function Ring({ side }: { side: 'back' | 'front' }) {
  return (
    <div className={`avatar-orbit avatar-orbit-${side}`} style={{ zIndex: side === 'back' ? 0 : 5 }}>
      <svg viewBox="0 0 220 120" width="220" height="120" fill="none">
        <path className="avatar-orbit-track" d={ORBIT} />
        <path className="avatar-orbit-tail" d={ORBIT} pathLength="100" />
        <path className="avatar-orbit-head" d={ORBIT} pathLength="100" />
      </svg>
      <div className="avatar-orbit-craft" style={{ offsetPath: `path('${ORBIT}')` }}>
        <svg viewBox="0 0 22 11" width="22" height="11" shapeRendering="crispEdges">
          <path fill="#2370be" d="M0 3h7v7H0zm15 0h7v7h-7z" />
          <path fill="#a9dcf9" d="M1 4h2v5H1zm3 0h2v5H4zm12 0h2v5h-2zm3 0h2v5h-2z" />
          <path fill="#e2e8f0" d="M8 2h6v8H8zM7 6h8v1H7zm3-6h2v2h-2z" />
          <path fill="#2370be" d="M10 4h2v3h-2z" />
        </svg>
      </div>
    </div>
  );
}

export default function AvatarOrbit({ side }: { side: 'back' | 'front' }) {
  return <Ring side={side} />;
}
