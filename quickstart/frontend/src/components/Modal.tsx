// Copyright (c) 2026, Digital Asset (Switzerland) GmbH and/or its affiliates. All rights reserved.
// SPDX-License-Identifier: 0BSD

import { type ReactNode, useId, useLayoutEffect, useRef } from 'react';
import { Button, type ButtonVariant } from './Button';
import { CloseButton } from './CloseButton';

const DIALOG_WIDTH = {
    lg: 'max-w-3xl',
    xl: 'max-w-6xl',
};

type ModalProps = {
    title: string;
    /** Runs on Escape and on the close button. It has to unmount the dialog. */
    onClose: () => void;
    /** Runs when the footer button is pressed. Without it, the footer button closes the dialog. */
    onConfirm?: () => void;
    children?: ReactNode;
    size?: keyof typeof DIALOG_WIDTH;
    confirmVariant?: ButtonVariant;
    confirmButtonLabel?: string;
    confirmButtonDisabled?: boolean;
};

const toastRoot = document.getElementById('toast-root')!;

/** Everything outside the topmost modal dialog is inert, so the notification has to be inside it. */
function moveToastToTopDialog() {
    const openDialogs = document.querySelectorAll('dialog[open]');
    (openDialogs[openDialogs.length - 1] ?? document.body).append(toastRoot);
}

/** A modal dialog. It is open for as long as it is mounted. */
export default function Modal({
    title,
    onClose,
    onConfirm,
    children,
    size = 'lg',
    confirmVariant,
    confirmButtonLabel = 'Close',
    confirmButtonDisabled,
}: ModalProps) {
    const titleId = useId();
    const dialogRef = useRef<HTMLDialogElement>(null);

    // `close()` gives focus back to the opener only while the dialog is in the page, and the cleanup
    // of a layout effect runs before React removes it.
    useLayoutEffect(() => {
        const dialog = dialogRef.current!;
        dialog.showModal();
        // The browser focuses the close button, where a held Enter key would close the dialog again.
        dialog.focus();
        moveToastToTopDialog();
        return () => {
            dialog.close();
            moveToastToTopDialog();
        };
    }, []);

    return (
        <dialog
            ref={dialogRef}
            aria-labelledby={titleId}
            onCancel={(event) => {
                // React also sends the event of a nested dialog to this handler.
                if (event.target === event.currentTarget) onClose();
            }}
            className={`m-auto max-h-[calc(100%-2rem)] w-[calc(100%-2rem)] overscroll-contain rounded-xl bg-background text-foreground shadow-xl outline-hidden backdrop:bg-overlay ${DIALOG_WIDTH[size]}`}
        >
            <div className="flex items-center justify-between gap-4 border-b border-border px-6 py-4">
                <h2
                    id={titleId}
                    className="text-lg font-semibold"
                >
                    {title}
                </h2>
                <CloseButton onClick={onClose} />
            </div>
            <div className="px-6 py-5">{children}</div>
            <div className="flex justify-end border-t border-border px-6 py-4">
                <Button
                    variant={confirmVariant}
                    disabled={confirmButtonDisabled}
                    onClick={onConfirm ?? onClose}
                >
                    {confirmButtonLabel}
                </Button>
            </div>
        </dialog>
    );
}
