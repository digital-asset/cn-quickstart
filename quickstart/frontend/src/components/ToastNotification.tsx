// Copyright (c) 2026, Digital Asset (Switzerland) GmbH and/or its affiliates. All rights reserved.
// SPDX-License-Identifier: 0BSD

import React from 'react';
import { createPortal } from 'react-dom';
import { useToast } from '../stores/toastStore';
import { CloseButton } from './CloseButton';

const toastRoot = document.getElementById('toast-root')!;

/** The notification at the top of the screen. An open `Modal` takes `#toast-root` into itself. */
const ToastNotification: React.FC = () => {
    const { message, show, hideError } = useToast();

    if (!show) return null;

    const isError = message.startsWith('Error:');

    return createPortal(
        <div
            id="liveToast"
            role="alert"
            className={`fixed inset-x-4 top-12 mx-auto max-w-88 overflow-hidden rounded-xl text-sm text-inverse shadow-lg forced-colors:outline ${isError ? 'bg-danger-solid' : 'bg-primary'}`}
        >
            <div className="flex items-center justify-between border-b border-inverse/20 px-4 py-2">
                <strong>{isError ? 'Error' : 'Success'}</strong>
                <CloseButton
                    tone="inverse"
                    onClick={hideError}
                />
            </div>
            <div className="px-4 py-3 wrap-break-word">{message}</div>
        </div>,
        toastRoot,
    );
};

export default ToastNotification;
