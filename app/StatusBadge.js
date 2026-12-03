import { statusIcon } from '@/lib/format';

// Status shown with an icon AND the word, never color alone
export default function StatusBadge({ status }) {
  const cls = `badge badge-${status.toLowerCase().replace(/\s+/g, '-')}`;
  return (
    <span className={cls}>
      <span aria-hidden="true">{statusIcon(status)} </span>
      {status}
    </span>
  );
}
