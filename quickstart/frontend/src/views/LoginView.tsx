// Copyright (c) 2026, Digital Asset (Switzerland) GmbH and/or its affiliates. All rights reserved.
// SPDX-License-Identifier: 0BSD

import React, { useEffect, useState } from 'react';
import { useToast } from '../stores/toastStore';
import api from '../api';
import { Client, LoginLink, FeatureFlags } from "../openapi";
import { Button, ButtonLink } from '../components/Button';
import { Field } from '../components/Form';
import { Page } from '../components/Page';
import { retryUntilSuccess } from '../utils/retry';

const LoginView: React.FC = () => {
    const [loginLinks, setLoginLinks] = useState<LoginLink[]>([]);
    const [featureFlags, setFeatureFlags] = useState<FeatureFlags | null>(null);
    const toast = useToast();

    useEffect(() => {
        const fetchLoginLinks = async () => {
            try {
                const client: Client = await api.getClient();
                const response = await client.listLinks();
                setLoginLinks(response.data);
                return true;
            } catch (error) {
                toast.displayError('Error fetching login links');
                return false;
            }
        };
        const fetchFeatureFlags = async () => {
            try {
                const client: Client = await api.getClient();
                const response = await client.getFeatureFlags();
                setFeatureFlags(response.data);
                return response.data.authMode !== 'oauth2' || (await fetchLoginLinks());
            } catch (error) {
                toast.displayError('Error fetching feature flags');
                return false;
            }
        };
        return retryUntilSuccess(fetchFeatureFlags);
    }, [toast]);

    const isOAuth2 = featureFlags?.authMode === 'oauth2';

    return (
        <Page title={isOAuth2 ? 'Login with OAuth 2.0' : 'Login'}>
            {isOAuth2 ? (
                <ul className="flex max-w-sm flex-col gap-2">
                    {loginLinks.map((link) => (
                        <li
                            key={link.url}
                            className="grid"
                        >
                            <ButtonLink href={link.url}>{link.name}</ButtonLink>
                        </li>
                    ))}
                </ul>
            ) : (
                <form
                    name="f"
                    action="login/shared-secret"
                    method="POST"
                    className="flex max-w-md items-end gap-3"
                >
                    <div className="flex-1">
                        <Field
                            label="User:"
                            name="username"
                        />
                    </div>
                    <Button
                        type="submit"
                        name="submit"
                        variant="primary"
                    >
                        Sign in
                    </Button>
                </form>
            )}
            <div className="mt-6 text-sm text-muted-foreground">
                <div>AppProvider user: app-provider{isOAuth2 && ', password: abc123'}</div>
                <div>AppUser user: app-user{isOAuth2 && ', password: abc123'}</div>
            </div>
        </Page>
    );
}

export default LoginView;
