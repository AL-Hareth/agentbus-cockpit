// The runners as the machine-actions framework gives them: GET
// /api/v0/runners carries record (control's record size), each row carries
// folders and generation, and GET /api/v0/runners/{id} reads one runner.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LiveDataSource } from '../data/LiveDataSource';
import { patchRunner } from '../components/RunnersList';
import { RunnerInfo } from '../types';

const BASE = 'http://cockpit.test';

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

const row = (id: string, generation?: number, extra: Partial<RunnerInfo> = {}): RunnerInfo => ({
  id,
  name: id,
  role: 'runner',
  online: true,
  last_seen: '2026-12-17T08:00:00Z',
  labels: [],
  harnesses: [],
  ...(generation !== undefined ? { generation } : {}),
  ...extra,
});

const RECORD = {
  data_folder: '/Users/ana/.agentbus',
  file_bytes: 2048,
  used_bytes: 1024,
  reusable_bytes: 1024,
  growth_per_day: null,
  measured_since: null,
  free_disk_bytes: 50_000_000_000,
  low_disk: false,
};

afterEach(() => vi.unstubAllGlobals());

describe('readRunners and getRunner', () => {
  it("readRunners keeps each row's folders and generation, and the record", async () => {
    const folders = [{ ref: 'fld_00000000000000a1', name: 'app', machine: 'con_a', runner: 'run_a' }];
    vi.stubGlobal('fetch', vi.fn(async () => json({ runners: [row('run_a', 7, { folders })], pending: [], record: RECORD })));
    const got = await new LiveDataSource({ baseUrl: BASE, token: 't' }).readRunners();
    expect(got?.record).toEqual(RECORD);
    expect(got?.runners[0].generation).toBe(7);
    expect(got?.runners[0].folders).toEqual(folders);
  });

  it('a record control cannot read is null; an older service sends none', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ runners: [], pending: [], record: null })));
    expect((await new LiveDataSource({ baseUrl: BASE, token: 't' }).readRunners())?.record).toBeNull();
    vi.stubGlobal('fetch', vi.fn(async () => json({ runners: [], pending: [] })));
    expect(await new LiveDataSource({ baseUrl: BASE, token: 't' }).readRunners()).toEqual({ runners: [], pending: [] });
  });

  it('getRunner reads GET /api/v0/runners/{id}: the row, or null on 404', async () => {
    const fn = vi.fn(async (input: string) =>
      new URL(input).pathname === '/api/v0/runners/run_a' ? json(row('run_a', 3)) : json({ error: 'no runner by that id' }, 404)
    );
    vi.stubGlobal('fetch', fn);
    const src = new LiveDataSource({ baseUrl: BASE, token: 't' });
    expect(await src.getRunner('run_a')).toMatchObject({ id: 'run_a', generation: 3 });
    expect(await src.getRunner('run_x')).toBeNull();
  });

  it('getRunner throws the service words on another failure', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ error: 'the store is busy' }, 500)));
    await expect(new LiveDataSource({ baseUrl: BASE, token: 't' }).getRunner('run_a')).rejects.toThrow('the store is busy');
  });
});

describe('patchRunner', () => {
  it('puts a newer report in place of its row', () => {
    const list = [row('run_a', 1), row('run_b', 1)];
    const next = patchRunner(list, row('run_b', 2, { online: false }));
    expect(next).not.toBe(list);
    expect((next as RunnerInfo[]).map((r) => [r.id, r.generation, r.online])).toEqual([
      ['run_a', 1, true],
      ['run_b', 2, false],
    ]);
  });

  it('an older generation (a read that came back late) leaves the list as it is', () => {
    const list = [row('run_a', 4)];
    expect(patchRunner(list, row('run_a', 3, { online: false }))).toBe(list);
  });

  it('the same generation still takes the row: online and last_seen are not the report', () => {
    const next = patchRunner([row('run_a', 4)], row('run_a', 4, { online: false })) as RunnerInfo[];
    expect(next[0].online).toBe(false);
  });

  it('a runner not listed yet is added; no list yet stays none', () => {
    expect((patchRunner([row('run_a', 1)], row('run_b', 1)) as RunnerInfo[]).map((r) => r.id)).toEqual(['run_a', 'run_b']);
    expect(patchRunner(undefined, row('run_a', 1))).toBeUndefined();
    expect(patchRunner(null, row('run_a', 1))).toBeNull();
  });
});
