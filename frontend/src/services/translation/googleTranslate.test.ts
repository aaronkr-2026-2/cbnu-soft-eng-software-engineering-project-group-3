import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  GoogleTranslate,
  LinePacer,
  TLLM_LINES_PER_MINUTE,
  TRANSLATE_ENDPOINT,
} from './googleTranslate';
import { safeError } from './provider';
import { estimateTranslation } from './batches';
import { parseSrt } from '../../core/srt/srt';

const signal = () => new AbortController().signal;
const input = [{ id: 'cue-7:0', text: 'Hello &amp; goodbye.' }];
const response = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status });
afterEach(() => vi.useRealTimers());
describe('official Google adapter', () => {
  it('uses the owner-funded gateway and NMT POST with stable local mapping', async () => {
    const fetcher = vi.fn().mockResolvedValue(
      response({
        data: { translations: [{ translatedText: 'Hola &amp; adiós.' }] },
      }),
    );
    vi.stubGlobal('fetch', fetcher);
    const provider = new GoogleTranslate('nmt');
    expect(await provider.translateBatch(input, 'es', signal())).toEqual([
      { id: 'cue-7:0', text: 'Hola & adiós.' },
    ]);
    const [url, options] = fetcher.mock.calls[0];
    expect(url).toBe(TRANSLATE_ENDPOINT);
    expect(options.headers['x-goog-api-key']).toBeUndefined();
    expect(JSON.parse(options.body)).toEqual({
      q: ['Hello &amp; goodbye.'],
      source: 'en',
      target: 'es',
      format: 'html',
      model: 'nmt',
    });
  });
  it.each(
    [[], [{ translatedText: 'one' }, { translatedText: 'two' }]].map(
      (translations) => ({ translations }),
    ),
  )('rejects a mismatched translation count', async ({ translations }) => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(response({ data: { translations } })),
    );
    await expect(
      new GoogleTranslate('fake').translateBatch(input, 'es', signal()),
    ).rejects.toThrow();
  });
  it.each(['', '<img src=x onerror=alert(1)>'])(
    'marks an empty or unsafe line as failed without keeping its text',
    async (translatedText) => {
      vi.stubGlobal(
        'fetch',
        vi
          .fn()
          .mockResolvedValue(
            response({ data: { translations: [{ translatedText }] } }),
          ),
      );
      const [result] = await new GoogleTranslate('fake').translateBatch(
        input,
        'es',
        signal(),
      );
      expect(result).toEqual({
        id: 'cue-7:0',
        text: '',
        error: expect.stringContaining('formatting'),
      });
    },
  );
  it('marks a line with changed formatting as failed', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          response({ data: { translations: [{ translatedText: 'Hola' }] } }),
        ),
    );
    const [result] = await new GoogleTranslate('fake').translateBatch(
      [{ id: '1', text: '<i>Hello</i>' }],
      'es',
      signal(),
    );
    expect(result.error).toContain('formatting');
  });
  it('restores the closing ♪ Google dropped from the reviewer sample', async () => {
    // Real Google NMT answer for this line on 2026-12-06.
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        response({
          data: {
            translations: [
              { translatedText: '♪ &#39;Өөр нэг охин дурлачихлаа&#39;' },
            ],
          },
        }),
      ),
    );
    expect(
      await new GoogleTranslate('nmt').translateBatch(
        [{ id: 'cue-19:0', text: "♪ 'Nother girl falls in love ♪" }],
        'mn',
        signal(),
      ),
    ).toEqual([{ id: 'cue-19:0', text: "♪ 'Өөр нэг охин дурлачихлаа' ♪" }]);
  });
  it('accepts a song line whose closing ♪ Google moved mid-line (real Dec 10, 2026 output)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        response({
          data: {
            translations: [
              { translatedText: '♪ Гол мөрөн бүр... ♪ гэдэгт би итгэдэг' },
            ],
          },
        }),
      ),
    );
    expect(
      await new GoogleTranslate('nmt').translateBatch(
        [{ id: 'cue-241:0', text: '♪ I believe that every river... ♪' }],
        'mn',
        signal(),
      ),
    ).toEqual([
      { id: 'cue-241:0', text: '♪ Гол мөрөн бүр... гэдэгт би итгэдэг ♪' },
    ]);
  });
  it('keeps the good lines when one line loses a sound bracket', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        response({
          data: {
            translations: [
              { translatedText: 'хаалга хаагдана' },
              { translatedText: 'Сайн уу.' },
            ],
          },
        }),
      ),
    );
    const [bad, good] = await new GoogleTranslate('nmt').translateBatch(
      [
        { id: 'a', text: '[door slams]' },
        { id: 'b', text: 'Hello.' },
      ],
      'mn',
      signal(),
    );
    expect(bad).toMatchObject({ id: 'a', text: '', error: expect.any(String) });
    expect(good).toEqual({ id: 'b', text: 'Сайн уу.' });
  });
  it('does not retry permission errors or echo response bodies', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue(
        response({ error: { message: 'secret-key-in-error' } }, 403),
      );
    vi.stubGlobal('fetch', fetcher);
    await expect(
      new GoogleTranslate('fake').translateBatch(input, 'es', signal()),
    ).rejects.toThrow('denied the project gateway request');
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(safeError(new Error('secret-key-in-error'))).not.toContain('secret');
  });
  it('shows an allowlisted gateway diagnosis without echoing provider content', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        response(
          {
            error: {
              category: 'quota',
              message: 'untrusted upstream response',
            },
          },
          403,
        ),
      ),
    );
    await expect(
      new GoogleTranslate('nmt').translateBatch(input, 'es', signal()),
    ).rejects.toThrow('quota was reached');
  });
  it('does not retry a production gateway that is deliberately disabled', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue(
        response({ error: { category: 'gateway_disabled' } }, 503),
      );
    vi.stubGlobal('fetch', fetcher);
    await expect(
      new GoogleTranslate('nmt').translateBatch(input, 'es', signal()),
    ).rejects.toThrow('production usage and abuse controls');
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it('distinguishes a daily quota from a short rate-limit window', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          response({ error: { category: 'daily_quota' } }, 403),
        ),
    );
    await expect(
      new GoogleTranslate('nmt').translateBatch(input, 'es', signal()),
    ).rejects.toThrow('midnight Pacific Time');
  });
  it('retries transient failures with an explicit bounded request count', async () => {
    vi.useFakeTimers();
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(response({}, 503))
      .mockResolvedValueOnce(response({}, 429))
      .mockResolvedValue(
        response({ data: { translations: [{ translatedText: 'Hola' }] } }),
      );
    vi.stubGlobal('fetch', fetcher);
    const onRequest = vi.fn();
    const promise = new GoogleTranslate('fake').translateBatch(
      input,
      'es',
      signal(),
      onRequest,
    );
    await vi.runAllTimersAsync();
    await expect(promise).resolves.toEqual([{ id: 'cue-7:0', text: 'Hola' }]);
    expect(onRequest).toHaveBeenCalledTimes(3);
  });
  it('uses the gateway rate-limit cooldown before retrying a 403', async () => {
    vi.useFakeTimers();
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        response(
          {
            error: {
              category: 'rate_limited',
              retryAfterSeconds: 60,
            },
          },
          403,
        ),
      )
      .mockResolvedValue(
        response({ data: { translations: [{ translatedText: 'Hola' }] } }),
      );
    vi.stubGlobal('fetch', fetcher);
    const onRequest = vi.fn();
    const onRetryDelay = vi.fn();
    const promise = new GoogleTranslate('nmt').translateBatch(
      input,
      'es',
      signal(),
      onRequest,
      onRetryDelay,
    );
    await vi.advanceTimersByTimeAsync(59999);
    expect(fetcher).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    await expect(promise).resolves.toEqual([{ id: 'cue-7:0', text: 'Hola' }]);
    expect(onRetryDelay).toHaveBeenCalledWith(60000);
    expect(onRequest).toHaveBeenCalledTimes(2);
  });
  it('counts recent lines and waits until enough leave the quota window', () => {
    const pacer = new LinePacer(120, 61000);
    expect(pacer.waitMs(120, 0)).toBe(0);
    pacer.record(100, 0);
    expect(pacer.waitMs(20, 0)).toBe(0);
    expect(pacer.waitMs(21, 0)).toBe(61000);
    pacer.record(20, 10000);
    expect(pacer.waitMs(100, 30000)).toBe(31000);
    expect(pacer.waitMs(120, 30000)).toBe(41000);
    expect(pacer.waitMs(120, 71000)).toBe(0);
  });
  it('paces TLLM so a batch waits instead of going over the per-minute quota', async () => {
    vi.useFakeTimers();
    const fetcher = vi.fn(async (_url: string, options: RequestInit) => {
      const { q } = JSON.parse(String(options.body)) as { q: string[] };
      return response({
        data: { translations: q.map((text) => ({ translatedText: text })) },
      });
    });
    vi.stubGlobal('fetch', fetcher);
    const lines = (count: number, prefix: string) =>
      Array.from({ length: count }, (_, i) => ({
        id: `${prefix}-${i}`,
        text: 'Hello.',
      }));
    const onRetryDelay = vi.fn();
    const provider = new GoogleTranslate('tllm', 15000, new LinePacer());
    await provider.translateBatch(lines(100, 'a'), 'mn', signal());
    expect(fetcher).toHaveBeenCalledTimes(1);
    const second = provider.translateBatch(
      lines(30, 'b'),
      'mn',
      signal(),
      undefined,
      onRetryDelay,
    );
    await vi.advanceTimersByTimeAsync(0);
    expect(onRetryDelay).toHaveBeenCalledWith(61000);
    await vi.advanceTimersByTimeAsync(60999);
    expect(fetcher).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    await expect(second).resolves.toHaveLength(30);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it('does not pace NMT requests', async () => {
    const fetcher = vi.fn(async (_url: string, options: RequestInit) => {
      const { q } = JSON.parse(String(options.body)) as { q: string[] };
      return response({
        data: { translations: q.map((text) => ({ translatedText: text })) },
      });
    });
    vi.stubGlobal('fetch', fetcher);
    const many = Array.from({ length: 128 }, (_, i) => ({
      id: `n-${i}`,
      text: 'Hello.',
    }));
    const provider = new GoogleTranslate('nmt');
    await provider.translateBatch(many, 'mn', signal());
    await provider.translateBatch(many, 'mn', signal());
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it('rejects a TLLM batch with more lines than the per-minute quota', async () => {
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);
    await expect(
      new GoogleTranslate('tllm', 15000, new LinePacer()).translateBatch(
        Array.from({ length: TLLM_LINES_PER_MINUTE + 1 }, (_, i) => ({
          id: `t-${i}`,
          text: 'Hello.',
        })),
        'mn',
        signal(),
      ),
    ).rejects.toThrow('exceeds supported limits');
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('times out response processing and stops after three attempts', async () => {
    vi.useFakeTimers();
    const fetcher = vi.fn(
      (_url: string, options: RequestInit) =>
        new Promise((_resolve, reject) =>
          options.signal?.addEventListener('abort', () =>
            reject(new DOMException('Aborted', 'AbortError')),
          ),
        ),
    );
    vi.stubGlobal('fetch', fetcher);
    const assertion = expect(
      new GoogleTranslate('fake', 10).translateBatch(input, 'es', signal()),
    ).rejects.toThrow('timed out');
    await vi.runAllTimersAsync();
    await assertion;
    expect(fetcher).toHaveBeenCalledTimes(3);
  });
  it('aborts a retry delay immediately', async () => {
    vi.useFakeTimers();
    const fetcher = vi.fn().mockResolvedValue(
      response(
        {
          error: { category: 'rate_limited', retryAfterSeconds: 60 },
        },
        403,
      ),
    );
    vi.stubGlobal('fetch', fetcher);
    const controller = new AbortController();
    const assertion = expect(
      new GoogleTranslate('fake').translateBatch(
        input,
        'es',
        controller.signal,
      ),
    ).rejects.toThrow('Cancelled');
    await vi.advanceTimersByTimeAsync(1);
    controller.abort();
    await assertion;
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it('fetches and validates supported languages through the gateway', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        response({
          data: { languages: [{ language: 'mn', name: 'Mongolian' }] },
        }),
      ),
    );
    const provider = new GoogleTranslate('fake');
    expect(await provider.getLanguages(signal())).toEqual([
      { code: 'mn', name: 'Mongolian' },
    ]);
  });
  it.each([
    null,
    [],
    42,
    { data: null },
    { data: { languages: {} } },
    { data: { languages: [{ language: 'mn', name: null }] } },
  ])('rejects irregular language JSON without trusting it', async (payload) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(payload)));
    await expect(
      new GoogleTranslate('nmt').getLanguages(signal()),
    ).rejects.toThrow();
  });
  it.each([
    null,
    [],
    42,
    { data: null },
    { data: { translations: {} } },
    { data: { translations: [null] } },
  ])(
    'rejects irregular translation JSON without saving it',
    async (payload) => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(payload)));
      await expect(
        new GoogleTranslate('nmt').translateBatch(input, 'es', signal()),
      ).rejects.toThrow();
    },
  );
});

describe('batch sizing and estimates', () => {
  const cue = parseSrt('1\n00:00:01,000 --> 00:00:05,000\nHello.')[0];
  it('counts the exact encoded provider strings in code points', () => {
    const estimate = estimateTranslation(
      [{ ...cue, text: '<i>A & B 👩</i>' }],
      'mn',
    );
    expect(estimate.characters).toBe(
      [...estimate.batches[0].inputs[0].text].length,
    );
    expect(estimate.usd).toBe((estimate.characters / 1000000) * 20);
  });
  it('uses the selected TLLM rate and an equal-output-length assumption', () => {
    const estimate = estimateTranslation([cue], 'mn', 'tllm');
    expect(estimate.outputCharactersAssumed).toBe(estimate.characters);
    expect(estimate.usd).toBe((estimate.characters / 1000000) * 20);
  });
  it('rejects a TLLM request above its 30,000-character input limit', async () => {
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);
    await expect(
      new GoogleTranslate('tllm').translateBatch(
        [{ id: 'too-large', text: 'x'.repeat(30001) }],
        'mn',
        signal(),
      ),
    ).rejects.toThrow('exceeds supported limits');
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('splits batches at the string limit and keeps each cue’s speaker segments together', () => {
    const cues = Array.from({ length: 65 }, (_, i) => ({
      ...cue,
      id: String(i),
      text: '- One. - Two.',
    }));
    const estimate = estimateTranslation(cues, 'mn');
    expect(estimate.batches.map((batch) => batch.inputs.length)).toEqual([
      128, 2,
    ]);
  });
  it('keeps TLLM batches within the 120-line per-minute quota', () => {
    const cues = Array.from({ length: 65 }, (_, i) => ({
      ...cue,
      id: String(i),
      text: '- One. - Two.',
    }));
    const estimate = estimateTranslation(cues, 'mn', 'tllm');
    expect(estimate.batches.map((batch) => batch.inputs.length)).toEqual([
      120, 10,
    ]);
  });
  it('rejects an oversized cue without losing text', () =>
    expect(() =>
      estimateTranslation([{ ...cue, text: 'x'.repeat(100001) }], 'mn'),
    ).toThrow('too large'));
});
