// Conversations are numbered 1, 2, 3… in the order they were started, which
// means more to people than the database id.
export function numberSessions(sessions) {
  const oldestFirst = [...sessions].sort(
    (a, b) => new Date(a.created_at) - new Date(b.created_at)
  );
  return new Map(oldestFirst.map((s, i) => [s.id, i + 1]));
}
