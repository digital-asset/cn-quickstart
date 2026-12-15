// Copyright (c) 2026, Digital Asset (Switzerland) GmbH and/or its affiliates. All rights reserved.
// SPDX-License-Identifier: 0BSD

import type React from 'react';
import { useEffect, useState } from 'react';
import { Button } from '../components/Button';
import { DeadlineDate } from '../components/DeadlineDate';
import LicenseArchiveModal from '../components/LicenseExpireModal.tsx';
import LicenseRenewalRequestModal from '../components/LicenseRenewalRequestModal.tsx';
import { Page } from '../components/Page';
import { Table, Td, Th } from '../components/Table';
import type { LicenseRenewRequest } from '../openapi.d.ts';
import { useLicenseStore } from '../stores/licenseStore';
import { useUserStore } from '../stores/userStore';
import { hasPassed } from '../utils/deadline';

type OpenDialog = { kind: 'renewals' | 'archive'; licenseId: string };

const LicensesView: React.FC = () => {
  const {
    licenses,
    fetchLicenses,
    initiateLicenseRenewal,
    initiateLicenseExpiration,
    completeLicenseRenewal,
    withdrawLicenseRenewalRequest,
  } = useLicenseStore();

  const { user, fetchUser } = useUserStore();
  const isAdmin = !!user?.isAdmin;
  const userWallet = user?.walletUrl || 'http://wallet.localhost:2000';

  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const selectedLicense = licenses.find((l) => l.contractId === dialog?.licenseId);
  const closeDialog = () => setDialog(null);

  useEffect(() => {
    void fetchUser();
    void fetchLicenses();
    const intervalId = setInterval(() => {
      void fetchLicenses();
    }, 5000);
    return () => clearInterval(intervalId);
  }, [fetchUser, fetchLicenses]);

  // The user can open another dialog before a request ends, so a handler changes only its own dialog.
  const handleArchive = async (description: string) => {
    if (!dialog) return;
    await initiateLicenseExpiration(dialog.licenseId, description);
    setDialog((open) => (open === dialog ? null : open));
  };

  const handleCompleteRenewal = async (
    licenseContractId: string,
    renewalRequestContractId: string,
    allocationContractId: string,
  ) => {
    const result = await completeLicenseRenewal(
      licenseContractId,
      renewalRequestContractId,
      allocationContractId,
    );
    if (result) {
      // A renewal replaces the license contract.
      setDialog((open) =>
        open === dialog ? { kind: 'renewals', licenseId: result.licenseId! } : open,
      );
    }
    await fetchLicenses();
  };

  const handleRenewalWithdraw = async (renewalContractId: string) => {
    await withdrawLicenseRenewalRequest(renewalContractId);
    await fetchLicenses();
  };

  const handleRenew = async (request: LicenseRenewRequest) => {
    if (!selectedLicense) return;
    await initiateLicenseRenewal(selectedLicense.contractId, request);
    await fetchLicenses();
  };

  return (
    <Page title="Licenses">
      <Table layout="fixed">
        <thead>
          <tr>
            <Th style={{ width: '100px' }}>License Contract ID</Th>
            {user?.isAdmin && <Th style={{ width: '120px' }}>User</Th>}
            <Th style={{ width: '190px' }}>Expires At</Th>
            <Th style={{ width: '70px' }}>License #</Th>
            <Th style={{ width: '80px' }}>Pending Renewals</Th>
            <Th style={{ width: '80px' }}>Accepted Renewals</Th>
            <Th style={{ width: '80px' }}>Status</Th>
            <Th style={{ width: '210px' }}>Actions</Th>
          </tr>
        </thead>
        <tbody>
          {licenses.map((license) => (
            <tr key={license.contractId}>
              <Td truncate>{license.contractId}</Td>
              {user?.isAdmin && <Td truncate>{license.user}</Td>}
              <Td>
                <DeadlineDate deadline={license.expiresAt} />
              </Td>
              <Td truncate>{license.licenseNum}</Td>
              <Td truncate>
                {license.renewalRequests?.filter((r) => !r.allocationCid).length || 0}
              </Td>
              <Td truncate>
                {license.renewalRequests?.filter((r) => r.allocationCid).length || 0}
              </Td>
              <Td truncate>{hasPassed(license.expiresAt) ? 'EXPIRED' : 'ACTIVE'}</Td>
              <Td>
                <div className="flex flex-wrap items-center gap-2">
                  {(isAdmin || (license.renewalRequests?.length ?? 0) > 0) && (
                    <Button
                      variant="primary"
                      onClick={() => setDialog({ kind: 'renewals', licenseId: license.contractId })}
                    >
                      Renewals
                    </Button>
                  )}
                  {hasPassed(license.expiresAt) && (
                    <Button
                      variant="danger"
                      onClick={() => setDialog({ kind: 'archive', licenseId: license.contractId })}
                    >
                      Archive
                    </Button>
                  )}
                </div>
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>

      {dialog?.kind === 'renewals' && selectedLicense && (
        <LicenseRenewalRequestModal
          license={selectedLicense}
          onClose={closeDialog}
          isAdmin={isAdmin}
          userWallet={userWallet}
          onIssueRenewal={handleRenew}
          onCompleteRenewal={handleCompleteRenewal}
          onWithdraw={handleRenewalWithdraw}
        />
      )}

      {dialog?.kind === 'archive' && selectedLicense && (
        <LicenseArchiveModal
          license={selectedLicense}
          onClose={closeDialog}
          onArchive={handleArchive}
        />
      )}
    </Page>
  );
};

export default LicensesView;
