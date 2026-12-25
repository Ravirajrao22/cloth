import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Modal } from './Modal';
import { Button } from './Button';

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
}) => {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button
            variant={tone === 'danger' ? 'danger' : 'primary'}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="flex gap-3.5">
        <div
          className={`h-11 w-11 rounded-2xl shrink-0 flex items-center justify-center border ${
            tone === 'danger'
              ? 'bg-[#FDEBF0] border-[#F5BCCE] text-[#C01048]'
              : 'bg-[#FEF6E6] border-[#F2D69E] text-[#9E5E06]'
          }`}
        >
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div className="text-[15px] text-[#221F1D] leading-relaxed">{message}</div>
      </div>
    </Modal>
  );
};
