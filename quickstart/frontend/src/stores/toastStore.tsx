// Copyright (c) 2026, Digital Asset (Switzerland) GmbH and/or its affiliates. All rights reserved.
// SPDX-License-Identifier: 0BSD

import React, { createContext, useContext, useState, useCallback, useMemo, useRef } from 'react'
import ToastNotification from '../components/ToastNotification'

interface ToastContextType {
    displayError: (message: string) => void
    displaySuccess: (message: string) => void
}

interface ToastProviderProps {
    children: React.ReactNode
}

const ToastContext = createContext<ToastContextType | undefined>(undefined)

/** Shows one notification at a time, and gives its children the callbacks that set it. */
export const ToastProvider = ({ children }: ToastProviderProps) => {
    const [message, setMessage] = useState('')
    const [show, setShow] = useState(false)
    const timeoutIdRef = useRef<ReturnType<typeof setTimeout> | null>(null)

    const hideError = useCallback(() => {
        setMessage('')
        setShow(false)
        if (timeoutIdRef.current !== null) {
            clearTimeout(timeoutIdRef.current)
            timeoutIdRef.current = null
        }
    }, [])

    const displayError = useCallback(
        (msg: string) => {
            setMessage(`Error: ${msg}`)
            setShow(true)
            if (timeoutIdRef.current !== null) {
                clearTimeout(timeoutIdRef.current)
            }
            timeoutIdRef.current = setTimeout(() => {
                hideError()
            }, 10000)
        },
        [hideError]
    )

    const displaySuccess = useCallback(
        (msg: string) => {
            setMessage(`Success: ${msg}`)
            setShow(true)
            if (timeoutIdRef.current !== null) {
                clearTimeout(timeoutIdRef.current)
            }
            timeoutIdRef.current = setTimeout(() => {
                hideError()
            }, 5000) // Success messages could auto-hide faster
        },
        [hideError]
    )

    // The queries of the stores depend on this object. If it changed with the message, each toast
    // would start them again.
    const toast = useMemo(() => ({ displayError, displaySuccess }), [displayError, displaySuccess])

    return (
        <ToastContext.Provider value={toast}>
            {children}
            {show && <ToastNotification message={message} onClose={hideError} />}
        </ToastContext.Provider>
    )
}

export const useToast = () => {
    const context = useContext(ToastContext)
    if (context === undefined) {
        throw new Error('useToast must be used within a ToastProvider')
    }
    return context
}
