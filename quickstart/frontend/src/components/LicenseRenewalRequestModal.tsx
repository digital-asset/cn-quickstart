import { useState } from 'react';
import Modal from './Modal.tsx';
import { Button } from './Button';
import { DeadlineDate } from './DeadlineDate';
import { Table, Td, Th } from './Table';
import type { License, LicenseRenewalRequest, LicenseRenewRequest } from '../openapi';
import LicenseRenewModal from '../components/LicenseRenewModal.tsx';

type Props = {
  license: License;
  onClose: () => void;
  isAdmin: boolean;
  userWallet: string;
  onIssueRenewal: (request: LicenseRenewRequest) => Promise<void> | void;
  onCompleteRenewal: (licenseContractId: string, renewalContractId: string, allocationCid: string) => Promise<void> | void;
  onWithdraw: (renewalContractId: string) => Promise<void> | void;
  formatDateTime: (iso?: string) => string;
};

export default function LicenseRenewalRequestModal({
  license,
  onClose,
  isAdmin,
  userWallet,
  onIssueRenewal,
  onCompleteRenewal,
  onWithdraw,
  formatDateTime,
}: Props) {
  const [showNewModal, setShowNewModal] = useState(false);

  function makeStatus(renewal: LicenseRenewalRequest) {
    if (renewal.settleDeadlinePassed) {
      return (
        <span title="This renewal request has expired and may be withdrawn by the app-provider.">
          EXPIRED
        </span>
      );
    }
    if (!renewal.allocationCid) {
      return (
        <span title="Pending allocation acceptance in the app-user's wallet.">
          AWAITING_ACCEPTANCE
        </span>
      );
    }
    return (
      <span title="Pending completion by the app-provider.">
        AWAITING_COMPLETION
      </span>
    );
  }

  function handleIssueRenewal(request: LicenseRenewRequest) {
    setShowNewModal(false);
    onIssueRenewal(request);
  }

  return (
    <Modal
      title="License Renewal Requests"
      onClose={onClose}
      size="xl"
    >

      <LicenseRenewModal
        show={showNewModal && isAdmin}
        license={license}
        onIssueRenewal={handleIssueRenewal}
        onClose={() => setShowNewModal(false)}
      /> 

      <div className="flex flex-col gap-5">
        <div>
          <strong>License Contract ID:</strong> {license.contractId.substring(0, 24)}...
        </div>
        {isAdmin && (
          <div>
            <Button
              variant="primary"
              onClick={() => setShowNewModal(true)}
            >
              New
            </Button>
          </div>
        )}
        <Table layout="fixed">
          <thead>
            <tr>
              <Th style={{ width: '90px' }}>Renewal Contract ID</Th>
              <Th style={{ width: '90px' }}>Request Id</Th>
              <Th style={{ width: '100px' }}>Requested At</Th>
              <Th style={{ width: '90px' }}>Extension</Th>
              <Th style={{ width: '60px' }}>Fee</Th>
              <Th style={{ width: '100px' }}>Prepare Until</Th>
              <Th style={{ width: '100px' }}>Settle Before</Th>
              <Th style={{ width: '100px' }}>Description</Th>
              <Th style={{ width: '150px' }}>Status</Th>
              <Th style={{ width: '190px' }}>Actions</Th>
            </tr>
          </thead>
          <tbody>
            {license.renewalRequests?.map((renewal) => (
              <tr key={renewal.contractId}>
                <Td
                  truncate
                  data-testid="renewal-contract-id"
                >
                  {renewal.contractId}
                </Td>
                <Td
                  truncate
                  data-testid="renewal-request-id"
                >
                  {renewal.requestId}
                </Td>
                <Td truncate>{formatDateTime(renewal.requestedAt)}</Td>
                <Td truncate>{renewal.licenseExtensionDuration}</Td>
                <Td truncate>{renewal.licenseFeeAmount}</Td>
                <Td>
                  <DeadlineDate
                    date={formatDateTime(renewal.prepareUntil)}
                    passed={renewal.prepareDeadlinePassed}
                  />
                </Td>
                <Td>
                  <DeadlineDate
                    date={formatDateTime(renewal.settleBefore)}
                    passed={renewal.settleDeadlinePassed}
                  />
                  {/* TODO https://github.com/digital-asset/cn-quickstart/issues/239
                       date component and remove server side computation of settleDeadlinePassed */}
                </Td>
                <Td truncate>{renewal.description}</Td>
                <Td truncate>{makeStatus(renewal)}</Td>
                <Td>
                  <div className="flex flex-wrap items-center gap-2">
                    {isAdmin && !renewal.settleDeadlinePassed && renewal.allocationCid && (
                      <Button
                        variant="primary"
                        onClick={() =>
                          onCompleteRenewal(
                            license.contractId,
                            renewal.contractId,
                            renewal.allocationCid!,
                          )
                        }
                      >
                        Complete Renewal
                      </Button>
                    )}
                    {isAdmin && (
                      <Button
                        variant="danger"
                        onClick={() => onWithdraw(renewal.contractId)}
                      >
                        Withdraw
                      </Button>
                    )}
                  </div>
                  {!isAdmin && !renewal.settleDeadlinePassed && !renewal.allocationCid && (
                    <>
                      Please accept the allocation request in your{' '}
                      <a
                        href={`${userWallet}/allocations`}
                        target="_blank"
                        rel="noopener"
                        className="font-medium text-primary underline hover:text-primary-hover"
                      >
                        wallet
                      </a>
                      .
                    </>
                  )}
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>
    </Modal>
  );
}
