import { Inbox } from 'lucide-react';
import type { ReactNode } from 'react';

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-10 px-6 rounded-DEFAULT bg-surface-container-low border border-outline-variant/30">
      <div className="h-12 w-12 rounded-full bg-surface-container-high flex items-center justify-center text-primary mb-3">
        {icon ?? <Inbox className="h-6 w-6" />}
      </div>
      <h3 className="text-headline-sm text-on-surface mb-1">{title}</h3>
      <p className="text-body-md text-on-surface-variant max-w-xs mb-4">{description}</p>
      {action}
    </div>
  );
}
