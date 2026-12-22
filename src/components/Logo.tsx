export function VoltioMark({
  size = 30,
  tone = 'color',
}: {
  size?: number;
  tone?: 'color' | 'reverse';
}) {
  const fillA = tone === 'reverse' ? '#FFFFFF' : '#3C4489';
  const fillB = tone === 'reverse' ? '#FFFFFF' : '#217079';
  return (
    <svg
      class="mark"
      width={size}
      height={(size * 74) / 94}
      viewBox="0 0 94 74"
      aria-hidden="true"
      focusable="false"
    >
      <path class="mark-a" d="M5 10 H25 L49 43 L34 62 Z" fill={fillA} />
      <path class="mark-b" d="M34 62 H51 L83 14 H63 Z" fill={fillB} />
      <circle class="mark-dot" cx="78" cy="7" r="7" fill="#0B9763" />
    </svg>
  );
}

export function VoltioLogo({ tone = 'color' }: { tone?: 'color' | 'reverse' }) {
  return (
    <span class={`logo ${tone === 'reverse' ? 'logo--reverse' : ''}`}>
      <VoltioMark size={29} tone={tone} />
      <span class="logo-word">VOLTIO</span>
    </span>
  );
}
