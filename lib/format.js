// Display helpers (no database access)
export function formatDate(isoDate) {
  if (!isoDate) return '—';
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  });
}

export function formatDateTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
    timeZone: 'America/Los_Angeles', timeZoneName: 'short',
  });
}

const STATUS_ICON = {
  Planned: '○', Released: '✓', 'In Progress': '▶', Completed: '✓', Closed: '■', Cancelled: '✕',
};

export function statusIcon(status) {
  return STATUS_ICON[status] ?? '•';
}
