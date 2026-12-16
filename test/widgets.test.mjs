import assert from 'node:assert/strict';
import test from 'node:test';
import { render as renderInfo } from '../widgets/info.mjs';
import { render as renderLogs } from '../widgets/logs.mjs';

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
