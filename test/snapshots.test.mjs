import assert from 'node:assert/strict';
import test from 'node:test';

const root = 'https://s3.example.ts.net/dream-dashboard';
process.argv.push(`--api-root=${root}`, '--api-key=legacy-fixture');

const { fetchMetrics } = await import('../lib/dashboard.mjs');

test('snapshot reads preserve paths and payloads while using unauthenticated GET', async (t) => {
    const recorded = [];
    const sampleTime = new Date(Date.now() - 5000).toUTCString();
    const health = { meta: { rc: 'ok' }, data: [
        { subsystem: 'wan', 'rx_bytes-r': 2, 'tx_bytes-r': 3, status: 'ok' },
        { subsystem: 'www', latency: 4 },
    ] };
    const replies = {
        '/proxy/network/api/s/default/stat/health': health,
        '/proxy/network/api/s/default/stat/device': {
            data: [{ name: 'Switch', type: 'usw', stat: { rx_bytes: 10 } }],
        },
        '/proxy/network/v2/api/site/default/clients/active': [
            { name: 'Client', rx_bytes: 20, tx_bytes: 30 },
        ],
        '/proxy/network/api/s/default/stat/report/monthly.site': {
            data: [{ time: 1, 'wan-rx_bytes': 6, 'wan-tx_bytes': 7 }],
        },
    };
    t.mock.method(globalThis, 'fetch', async (url, options) => {
        assert.ok(url.href.startsWith(`${root}/`));
        const path = url.href.slice(root.length);
        assert.ok(Object.hasOwn(replies, path), path);
        assert.equal(options.method, 'GET');
        assert.equal(options.redirect, 'error');
        assert.deepEqual(options.headers, { Accept: 'application/json' });
        assert.equal(options.body, undefined);
        assert.equal(options.dispatcher, undefined);
        recorded.push(path);
        return Response.json(replies[path], { headers: { 'Last-Modified': sampleTime } });
    });

    const result = await fetchMetrics();

    assert.deepEqual(recorded.sort(), Object.keys(replies).sort());
    assert.deepEqual(result.raw, health);
    assert.equal(result.points[0].time.toUTCString(), sampleTime);
    assert.equal(result.points[0].downloadBps, 16);
    assert.equal(result.points[0].uploadBps, 24);
    assert.equal(result.points[0].latencyMs, 4);
    assert.equal(result.monthlyUsage.totalBytes, 13);
    assert.equal(result.clients.items[0].name, 'Client');
    assert.equal(result.devices.items[0].name, 'Switch');
});
