import { useState } from 'react';
import Modal from './Modal.tsx';
import { Input, Label } from './Form';
import type { License } from '../openapi';

type Props = {
  license: License;
  onClose: () => void;
  onArchive: (description: string) => void;
};

export default function LicenseArchiveModal({
  license,
  onClose,
  onArchive,
}: Props) {
  const [expireDescription, setExpireDescription] = useState('');
  const [isArchiving, setIsArchiving] = useState(false);

  return (
    <Modal
      title="Archive License"
      onClose={onClose}
      onConfirm={() => {
        if (!expireDescription.trim()) return;
        setIsArchiving(true);
        onArchive(expireDescription);
      }}
      confirmVariant="danger"
      confirmButtonLabel="Archive"
      confirmButtonDisabled={isArchiving}
    >
      <div className="flex flex-col gap-4">
        <div>
          <strong>License Contract ID:</strong> {license.contractId.substring(0, 24)}...
        </div>
        <div className="grid grid-cols-[auto_1fr] items-center gap-2">
          <Label htmlFor="expire-description">Description:</Label>
          <Input
            id="expire-description"
            value={expireDescription}
            onChange={(e) => setExpireDescription(e.target.value)}
          />
        </div>
      </div>
    </Modal>
  );
}
