/** "2026-12-02" -> "Wednesday, Dec 2" (parsed as UTC so it never shifts a day). */
export const formatDate = (isoDay: string): string => {
  const date = new Date(`${isoDay}T00:00:00Z`);
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
};
