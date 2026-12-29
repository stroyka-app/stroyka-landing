// The same as css/still.css, at once, when scripts are switched off: the server sends each movement
// in its first frame, which is invisible. What needs a script is taken away. No ">" or quotes in
// here: React would write them as entities.
const CSS = `
.mv { opacity: var(--o, 1) !important; transform: none !important; stroke-dasharray: none !important; animation: none !important; }
.dg i { visibility: visible !important; }
.dg b, .bar, .act, .write, .work em, footer button { display: none !important; }
main { padding-bottom: 48px !important; }
`;

export function StillWithoutScript({ nonce }: { nonce?: string }) {
  return (
    <noscript>
      <style nonce={nonce}>{CSS}</style>
    </noscript>
  );
}
