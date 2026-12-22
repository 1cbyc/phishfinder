/** The fishing float: the logo, and the thing that reacts to a scan. */
export default function Bobber({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 88" className={className} aria-hidden="true">
      <rect x="29" y="0" width="6" height="26" rx="3" fill="#10232e" />
      <circle cx="32" cy="54" r="30" fill="#fff" />
      <path d="M2 54a30 30 0 0 1 60 0Z" fill="#e5412d" />
      <path d="M2 54h60" stroke="#10232e" strokeWidth="5" />
      <circle cx="32" cy="54" r="30" fill="none" stroke="#10232e" strokeWidth="4" />
    </svg>
  );
}
