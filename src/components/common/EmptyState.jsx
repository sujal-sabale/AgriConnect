import { Inbox } from 'lucide-react';

export default function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
}) {
  return (
    <div className="empty-state" role="status">
      <div className="empty-state-icon">
        <Icon size={28} aria-hidden="true" />
      </div>
      <h4>{title}</h4>
      {description && <p>{description}</p>}
      {action && <div style={{ marginTop: '14px' }}>{action}</div>}
    </div>
  );
}

