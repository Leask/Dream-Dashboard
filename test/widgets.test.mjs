import assert from 'node:assert/strict';
import test from 'node:test';
import { render as renderInfo } from '../widgets/info.mjs';
import { render as renderLogs } from '../widgets/logs.mjs';
import { render as renderThroughput } from '../widgets/throughput.mjs';

test('Events scrolls to the newest retained entry', () => {
    const time = new Date('2026-12-16T19:00:00Z');
    const logs = Array.from({ length: 51 }, (_, index) => ({
        time,
        message: 'Event ' + (index + 1),
    }));
    let items;
    let scrollTarget;
    renderLogs({ logs }, {
        setItems(value) { items = value; },
        scrollTo(index) {
            assert.ok(items);
            scrollTarget = index;
        },
    });

    assert.equal(items.length, 50);
    assert.match(items[0], /Event 2$/);
    assert.match(items.at(-1), /Event 51$/);
    assert.equal(scrollTarget, items.length);
});

test('Gateway shows the snapshot age near the top', (t) => {
    const time = new Date('2026-12-16T19:00:00Z');
    t.mock.method(Date, 'now', () => time.getTime() + 8_000);
    let markdown;
    renderInfo({ metrics: [{ time }], info: { snapshotMode: true } }, {
        setMarkdown(value) { markdown = value; },
    });

    assert.equal(markdown.split('\n')[1], '**Updated**: 8s ago');
});

test('Throughput title identifies the latest plotted sample', () => {
    const metrics = [
        { time: new Date(2026, 11, 16, 15, 51, 8), downloadBps: 1_000_000 },
        { time: new Date(2026, 11, 16, 15, 54, 49), downloadBps: 2_000_000 },
    ];
    let label;
    let series;
    const chart = {
        setLabel(value) { label = value; },
        setData(value) { series = value; },
    };

    renderThroughput({ metrics }, chart);
    assert.equal(label, 'Gateway Throughput (Mbps) | Latest 15:54:49');
    assert.deepEqual(series[0].x, ['15:51:08', '15:54:49']);
    assert.deepEqual(series[0].y, [1, 2]);

    renderThroughput({ metrics: [] }, chart);
    assert.equal(label, 'Gateway Throughput (Mbps)');
});
