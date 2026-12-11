import assert from 'node:assert/strict';
import test from 'node:test';
import { gzipSync } from 'node:zlib';
import { MockAgent, getGlobalDispatcher, setGlobalDispatcher } from 'undici';

process.argv.push('--api-key=test-key', '--gateway=127.0.0.1', '--verify-ssl=true');

const {
    decodeResponseBody,
    fetchMetrics,
    listPayload,
    parseJsonBody,
} = await import('../lib/dashboard.mjs');

test('decodeResponseBody inflates gzip bodies without encoding headers', () => {
    const body = '{ "data": [{ "subsystem": "wan" }] }';

    assert.equal(decodeResponseBody(gzipSync(body)), body);
});

test('parseJsonBody parses JSON even without a content type', () => {
    const body = '{ "data": [{ "subsystem": "wan" }] }';

    assert.deepEqual(parseJsonBody(body), {
        data: [{ subsystem: 'wan' }],
    });
});

test('parseJsonBody ignores non-JSON bodies without a content type', () => {
    assert.deepEqual(parseJsonBody('<html>ok</html>'), {});
});

test('listPayload returns top-level arrays', () => {
    assert.deepEqual(listPayload([{ subsystem: 'wan' }], 'data'), [
        { subsystem: 'wan' },
    ]);
});

test('listPayload unwraps known array fields', () => {
    assert.deepEqual(listPayload({ data: [{ subsystem: 'www' }] }, 'data'), [
        { subsystem: 'www' },
    ]);
});

test('listPayload returns an empty list for non-list payloads', () => {
    assert.deepEqual(listPayload({ data: { subsystem: 'wan' } }, 'data'), []);
});

test('direct UniFi keeps API-key authentication and the monthly report POST', async (t) => {
    const previousDispatcher = getGlobalDispatcher();
    const agent = new MockAgent();
    agent.disableNetConnect();
    setGlobalDispatcher(agent);
    t.after(async () => {
        setGlobalDispatcher(previousDispatcher);
        await agent.close();
    });

    const gateway = agent.get('https://127.0.0.1');
    const headers = { 'X-API-Key': 'test-key' };
    const reads = {
        '/proxy/network/api/s/default/stat/health': {
            data: [{ subsystem: 'wan', status: 'active' }],
        },
        '/proxy/network/api/s/default/stat/device': { data: [] },
        '/proxy/network/v2/api/site/default/clients/active': [],
    };
    for (const [path, response] of Object.entries(reads)) {
        gateway.intercept({ path, method: 'GET', headers }).reply(200, response);
    }
    gateway.intercept({
        path: '/proxy/network/api/s/default/stat/report/monthly.site',
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: (body) => {
            const input = JSON.parse(body);
            return input.end % 3_600_000 === 0
                && input.end - input.start === 400 * 24 * 3_600_000
                && input.attrs.join(',') === 'wan-tx_bytes,wan-rx_bytes,time';
        },
    }).reply(200, { data: [{ time: 1, 'wan-rx_bytes': 6, 'wan-tx_bytes': 7 }] });

    const result = await fetchMetrics();

    assert.equal(result.status, 'active');
    assert.equal(result.monthlyUsage.totalBytes, 13);
    agent.assertNoPendingInterceptors();
});
