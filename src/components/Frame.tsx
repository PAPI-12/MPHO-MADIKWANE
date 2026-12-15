export function Arrow({ className, down }: { className?: string; down?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`h-5 w-5${down ? " rotate-90" : ""}${className ? ` ${className}` : ""}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.4}
      aria-hidden="true"
    >
      <path d="M2 12h19M14 5l7 7-7 7" />
    </svg>
  );
}
