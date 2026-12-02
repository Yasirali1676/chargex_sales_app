import React from 'react';
import { createPortal } from 'react-dom';
import { useInvoiceDetailController } from '../../viewmodels/useInvoiceDetailController';
import InvoiceDetailModals from './InvoiceDetailModals';
import Modal from './Modal';

function InvoiceOverlay({ invoice_key, onClose }) {
  const vm = useInvoiceDetailController({ invoice_key });

  return (
    <InvoiceDetailModals
      vm={vm}
      onClose={() => {
        vm.setDetailId(null);
        onClose();
      }}
    />
  );
}

/**
 * Dashboard stream / notification bell overlay.
 * Invoices use the same read-only detail modal as the Invoices page.
 * Other notifications show title and body only.
 */
export default function NotificationRecordView({ item, onClose }) {
  if (!item) return null;
  if (item.invoice_key) {
    return <InvoiceOverlay invoice_key={item.invoice_key} onClose={onClose} />;
  }

  return createPortal(
    <Modal title={item.title || 'View'} onClose={onClose} size="lg">
      <div className="space-y-2">
        <p className="text-sm text-white font-medium">{item.title || 'Notification'}</p>
        {item.body ? <p className="text-sm text-slate-400 whitespace-pre-wrap">{item.body}</p> : null}
        {item.created_at ? (
          <p className="text-[11px] text-slate-500 font-mono">{new Date(item.created_at).toLocaleString()}</p>
        ) : null}
      </div>
    </Modal>,
    document.body,
  );
}
