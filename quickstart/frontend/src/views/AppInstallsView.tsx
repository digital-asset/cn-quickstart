// Copyright (c) 2026, Digital Asset (Switzerland) GmbH and/or its affiliates. All rights reserved.
// SPDX-License-Identifier: 0BSD

import React, { useEffect } from 'react';
import { useAppInstallStore } from '../stores/appInstallStore';
import { useUserStore } from '../stores/userStore';
import { Button } from '../components/Button';
import { Page } from '../components/Page';
import { Table, Td, Th } from '../components/Table';
import type { AppInstallUnified } from '../types';

const AppInstallsView: React.FC = () => {
  const {
    unifiedInstalls,
    fetchAll,
    accept,
    reject,
    createLicense,
    cancelInstall,
  } = useAppInstallStore();
  const { user, fetchUser } = useUserStore();

  useEffect(() => {
    fetchUser();
    fetchAll();
    const intervalId = setInterval(() => {
      fetchAll();
    }, 5000);
    return () => clearInterval(intervalId);
  }, [fetchUser, fetchAll]);

  return (
    <Page title="App Installs">
      <p className="mb-6 rounded-lg border border-border bg-muted-subtle px-4 py-3 text-sm">
        <strong>Note:</strong> Run <code>make create-app-install-request</code> to submit an
        AppInstallRequest
      </p>
      <Table layout="fixed">
        <thead>
          <tr>
            <Th style={{ width: '110px' }}>Contract ID</Th>
            {user?.isAdmin && <Th style={{ width: '130px' }}>User</Th>}
            <Th style={{ width: '100px' }}># Licenses</Th>
            <Th style={{ width: '140px' }}>Meta</Th>
            <Th style={{ width: '190px' }}>Status</Th>
            <Th style={{ width: '240px' }}>Actions</Th>
          </tr>
        </thead>
        <tbody>
          {unifiedInstalls.map((item: AppInstallUnified) => (
            <tr key={item.contractId}>
              <Td truncate>{item.contractId}</Td>
              {user?.isAdmin && <Td truncate>{item.user}</Td>}
              <Td data-testid="num-licenses">{item.numLicensesCreated}</Td>
              <Td truncate>{item.meta ? JSON.stringify(item.meta.data) : '{}'}</Td>
              <Td truncate>
                {item.status === 'REQUEST' ? 'AWAITING_ACCEPTANCE' : 'ACCEPTED'}
              </Td>
              <Td>
                {item.status === 'REQUEST' ? (
                  user?.isAdmin ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {unifiedInstalls.findIndex(
                        (i) => i.status === 'INSTALL' && i.user === item.user,
                      ) === -1 && (
                        <Button
                          variant="primary"
                          onClick={() => accept(item.contractId, item.meta, {})}
                        >
                          Accept
                        </Button>
                      )}
                      <Button
                        variant="warning"
                        onClick={() => reject(item.contractId, {})}
                      >
                        Reject
                      </Button>
                    </div>
                  ) : null
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="danger"
                      onClick={() => cancelInstall(item.contractId, {})}
                    >
                      Cancel
                    </Button>
                    {user?.isAdmin && (
                      <Button
                        variant="primary"
                        onClick={() => createLicense(item.contractId, {})}
                      >
                        Create License
                      </Button>
                    )}
                  </div>
                )}
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Page>
  );
};

export default AppInstallsView;
