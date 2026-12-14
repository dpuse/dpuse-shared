import { safeParse } from 'valibot';
import { describe, expect, it } from 'vitest';

import { connectorUsageIdSchema } from '@/component/module/connector/connectorConfig.schema';
import {
    constructConnectorCategoryConfig,
    constructConnectorItemTypeConfig,
    constructConnectorUsageConfig,
    determineConnectorUsageId,
    getConnectorActionsTable
} from '@/component/module/connector';

describe('determineConnectorUsageId', () => {
    it('returns source when only source actions are implemented', () => {
        expect(determineConnectorUsageId(['getRecord', 'listNodes', 'retrieveRecords'])).toBe('source');
    });

    it('returns destination when only destination actions are implemented', () => {
        expect(determineConnectorUsageId(['createObject', 'dropObject', 'upsertRecords'])).toBe('destination');
    });

    it('returns bidirectional when both source and destination actions are implemented', () => {
        expect(determineConnectorUsageId(['retrieveRecords', 'upsertRecords'])).toBe('bidirectional');
    });

    it('returns unknown when the connector implements no source or destination actions', () => {
        expect(determineConnectorUsageId(['describeConnection'])).toBe('unknown');
    });

    it('returns bidirectional for a store connector, which loads and queries records', () => {
        expect(determineConnectorUsageId(['closeStore', 'dropObject', 'loadObjectRecords', 'openStore', 'queryRecords'])).toBe('bidirectional');
    });

    it('returns destination when only the file-writing actions are implemented', () => {
        expect(determineConnectorUsageId(['createFolder', 'dropFolder', 'renameNode', 'writeObjectContent'])).toBe('destination');
    });

    it('returns bidirectional for a file store that the user can add files to', () => {
        expect(determineConnectorUsageId(['dropObject', 'listNodes', 'previewObject', 'retrieveRecords', 'writeObjectContent'])).toBe('bidirectional');
    });

    it('returns unknown when the connector only opens and closes a store', () => {
        expect(determineConnectorUsageId(['closeStore', 'openStore'])).toBe('unknown');
    });

    it('returns unknown when no actions are implemented', () => {
        expect(determineConnectorUsageId([])).toBe('unknown');
    });
});

describe('connectorUsageIdSchema', () => {
    it('accepts unknown, so a connector config can record that no usage was identified', () => {
        expect(safeParse(connectorUsageIdSchema, 'unknown').success).toBe(true);
    });
});

describe('constructConnectorCategoryConfig', () => {
    it('localizes a known category', () => {
        expect(constructConnectorCategoryConfig('fileStore')).toEqual({ label: 'File Store', description: '' });
        expect(constructConnectorCategoryConfig('fileStore', 'es')).toEqual({ label: 'Almacén de Archivos', description: '' });
    });

    it('uses the id as the label for an unknown category', () => {
        expect(constructConnectorCategoryConfig('nonsense')).toEqual({ label: 'nonsense', description: '' });
    });
});

describe('constructConnectorItemTypeConfig', () => {
    it('localizes a known item type', () => {
        expect(constructConnectorItemTypeConfig('apiEndpoint')).toEqual({ label: 'API Endpoint', description: '' });
        expect(constructConnectorItemTypeConfig('table', 'es')).toEqual({ label: 'Tabla', description: '' });
    });

    it('uses the id as the label for an unknown item type', () => {
        expect(constructConnectorItemTypeConfig('nonsense')).toEqual({ label: 'nonsense', description: '' });
    });
});

describe('constructConnectorUsageConfig', () => {
    it('localizes a known usage', () => {
        expect(constructConnectorUsageConfig('bidirectional')).toEqual({ label: 'Bidirectional', description: '' });
        expect(constructConnectorUsageConfig('source', 'es')).toEqual({ label: 'Origen', description: '' });
    });

    it('labels the unknown usage that a connector with no source or destination actions gets', () => {
        expect(constructConnectorUsageConfig('unknown')).toEqual({ label: 'Unknown', description: '' });
        expect(constructConnectorUsageConfig('unknown', 'es')).toEqual({ label: 'Desconocido', description: '' });
    });

    it('uses the id as the label for an unknown usage', () => {
        expect(constructConnectorUsageConfig('nonsense')).toEqual({ label: 'nonsense', description: '' });
    });
});

describe('getConnectorActionsTable', () => {
    it('ticks only the supported actions and lists every action in a markdown table', () => {
        const table = getConnectorActionsTable(['getRecord', 'upsertRecords']);
        const rows = table.trimEnd().split('\n');

        expect(rows[0]).toBe('|Action|Supported|');
        expect(rows[1]).toBe('|:----|:-------:|');
        expect(rows).toHaveLength(26); // Two header rows, then one row per action.
        expect(table).toContain('| Get Record | ✓ |');
        expect(table).toContain('| Upsert Records | ✓ |');
        expect(table).toContain('| Audit Object Content |  |');
        expect(table).toContain('| Query Records |  |');
    });
});
