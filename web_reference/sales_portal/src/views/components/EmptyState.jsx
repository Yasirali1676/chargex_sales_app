import React from 'react';
import Icon, { hasIcon } from './Icon';

/**
 * Shared empty-list copy: title + what to do next.
 */
export default function EmptyState({ icon = 'clipboard', title, description }) {
  return (
    <div className="empty-state">
      <div className="empty-state-icon" aria-hidden="true">
        {typeof icon === 'string' && hasIcon(icon) ? (
          <Icon name={icon} className="w-7 h-7 text-slate-400" />
        ) : icon}
      </div>
      <p className="empty-state-title">{title}</p>
      {description ? <p className="empty-state-description">{description}</p> : null}
    </div>
  );
}
