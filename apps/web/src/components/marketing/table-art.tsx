/** Original spot illustrations shared by the receipt, account and wallet surfaces. */
export function CoinPair({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 166" fill="none" stroke="var(--ink)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <g transform="rotate(-18 76 88)">
        <path d="M59 125q-15 26-32 5m50-1q4 21 24 20M39 84Q4 97 11 69" />
        <ellipse cx="79" cy="83" rx="51" ry="54" fill="#F49C61" />
        <ellipse cx="70" cy="82" rx="48" ry="54" fill="var(--butter)" />
        <path d="M35 62q9-18 28-21" stroke="white" strokeWidth="6" />
        <path d="M56 78v8m24-8v8" strokeWidth="6" />
        <path d="M58 98q11 11 21 0M117 57l6 2m-4 10 8 2m-8 11 9 2m-11 10 9 3" />
      </g>
      <g transform="rotate(16 155 81)">
        <path d="M130 106q-19 26-5 33m33-34q22 30 37 8M185 65q31 11 21-20" />
        <path d="M115 16h76v100l-10-8-10 8-10-8-10 8-10-8-10 8-9-8-7 8Z" fill="white" />
        <path d="M125 31h34m11 0h9m-54 10h54" strokeDasharray="4 5" />
        <path d="M136 62v7m25-7v7" strokeWidth="6" />
        <path d="M141 80q9 10 17 0m-43-10q-29 10-28-11" />
      </g>
      <path d="m18 12 4 10 10 4-10 4-4 10-4-10-10-4 10-4zm178 114 4 11 11 4-11 4-4 11-4-11-11-4 11-4Z" fill="var(--seafoam)" />
    </svg>
  );
}

export function Pizza() {
  return (
    <svg viewBox="0 0 130 130" aria-hidden="true" className="pizza" stroke="var(--ink)" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round">
      <circle cx="65" cy="65" r="60" fill="white" />
      <circle cx="65" cy="65" r="51" fill="var(--melon)" />
      <path d="M65 108a43 43 0 1 1 29-74L65 65l43 1a43 43 0 0 1-43 42Z" fill="var(--butter)" />
      <path d="M25 51l40 14-32 26m23-68 9 42 17 39m-17-39-8 42" fill="none" />
      <g fill="#fb7556"><circle cx="42" cy="43" r="7"/><circle cx="43" cy="69" r="6"/><circle cx="73" cy="39" r="7"/><circle cx="88" cy="79" r="7"/></g>
      <path d="M83 55l28-36q17 12 16 38Z" fill="var(--butter)" />
      <path d="M108 24q12 10 12 31" stroke="#ee9168" strokeWidth="6" fill="none" />
      <circle cx="105" cy="43" r="6" fill="#fb7556"/>
    </svg>
  );
}
