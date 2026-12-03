export function Card({ children, className = "", ...props }) {
  return (
    <div
      className={`bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 transition-colors duration-150 ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
