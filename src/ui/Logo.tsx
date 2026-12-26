/** The barbell with a plus. It takes the person's accent color. The home-screen icon in public/icon.svg is the same shape, always in hot pink. */
export const Mark = ({ size = 28 }: { size?: number }) => <svg viewBox="0 0 48 32" width={size * 1.5} height={size} fill="none" strokeLinecap="round" aria-hidden="true">
  <g stroke="var(--accent)" strokeWidth="3"><path d="M3 20h38M8.5 13.5v13M13.5 9.5v21M30.5 9.5v21M35.5 13.5v13" /></g><path d="M42 3v8M38 7h8" stroke="var(--ink)" strokeWidth="2" /></svg>

export const Wordmark = () => <span className="wordmark">Pretty Strong</span>
