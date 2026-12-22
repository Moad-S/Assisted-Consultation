// Three staggered lines: question, answer, question.
export default function Logo() {
  return (
    <span className="flex items-center gap-2.5 text-record">
      <svg width="24" height="22" viewBox="0 0 24 22" fill="currentColor" aria-hidden="true">
        <path d="M0 1h16v5H0zM8 8.5h16v5H8zM0 16h16v5H0z" />
      </svg>
      <span className="text-lg font-bold">Care AI</span>
    </span>
  );
}
