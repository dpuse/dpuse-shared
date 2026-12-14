import { safeParse } from 'valibot';
import { describe, expect, it } from 'vitest';

import { connectorConfigSchema } from '@/component/module/connector/connectorConfig.schema';

// Every field the schema requires.
const CONNECTOR_CONFIG = {
    actionNames: ['listNodes'],
    category: null,
    categoryId: 'curatedDataset',
    description: {},
    firstCreatedAt: null,
    icon: null,
    iconDark: null,
    id: 'dpuse-connector-example',
    implementations: { default: { authMethodId: 'none', maxConnectionCount: 1 } },
    isAvailableToGuests: true,
    itemTypeId: 'apiEndpoint',
    label: {},
    lastUpdatedAt: null,
    proxyHosts: ['api.example.com'],
    status: null,
    statusId: null,
    typeId: 'connector',
    usage: null,
    usageId: 'source',
    vendorAccountURL: null,
    vendorDocumentationURL: null,
    vendorHomeURL: null,
    version: '1.0.0'
};

describe('connectorConfigSchema', () => {
    it('accepts a connector that reaches a host through the proxy', () => {
        expect(safeParse(connectorConfigSchema, CONNECTOR_CONFIG).success).toBe(true);
    });

    it('accepts a connector that uses no proxy and needs a sign-in', () => {
        expect(safeParse(connectorConfigSchema, { ...CONNECTOR_CONFIG, isAvailableToGuests: false, proxyHosts: [] }).success).toBe(true);
    });

    // dpuse-api's proxy reads both for every request, so neither may be left out.
    it.each(['isAvailableToGuests', 'proxyHosts'])('rejects a connector without %s', (fieldName) => {
        const config = Object.fromEntries(Object.entries(CONNECTOR_CONFIG).filter(([name]) => name !== fieldName));
        expect(safeParse(connectorConfigSchema, config).success).toBe(false);
    });

    it('rejects a field it does not know', () => {
        expect(safeParse(connectorConfigSchema, { ...CONNECTOR_CONFIG, proxyHost: 'api.example.com' }).success).toBe(false);
    });
});
