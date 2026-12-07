import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { PublicReport, PublicReportRow } from "./public";

/**
 * Un client Supabase de jucărie: ține minte cine ascultă canalul și răspunde la
 * citiri cu ce îi punem în coadă. Ajunge ca să verificăm ce face hook-ul cu
 * semnalele, fără rețea și fără server de Realtime.
 */
const fake = vi.hoisted(() => {
  const state = {
    onChange: null as null | (() => void),
    onStatus: null as null | ((status: string) => void),
    reads: 0,
    queue: [] as Array<{ data: unknown; error: unknown }>,
    removed: 0,
  };

  const query = {
    select: () => query,
    order: () => query,
    retry: () => query,
    returns: () => query,
    then: (resolve: (value: unknown) => void) => {
      state.reads += 1;
      resolve(state.queue.shift() ?? { data: null, error: { message: "fără răspuns" } });
    },
  };

  const channel = {
    on: (_type: string, _filter: unknown, callback: () => void) => {
      state.onChange = callback;
      return channel;
    },
    subscribe: (callback: (status: string) => void) => {
      state.onStatus = callback;
      return channel;
    },
  };

  const client = {
    from: () => query,
    channel: () => channel,
    removeChannel: async () => {
      state.removed += 1;
    },
  };

  return { state, client };
});

vi.mock("@/lib/supabase/client", () => ({ createClient: () => fake.client }));

const { useLiveReports } = await import("./use-live-reports");

function row(id: string): PublicReportRow {
  return {
    id,
    category: "pothole",
    status: "open",
    description: `Sesizarea ${id}`,
    latitude: 45.64,
    longitude: 25.59,
    institution: null,
    created_at: "2026-11-30T10:00:00Z",
    resolved_at: null,
    author_label: null,
    has_photo: false,
  };
}

const initial: PublicReport[] = [
  {
    id: "a",
    category: "pothole",
    status: "open",
    description: "Sesizarea a",
    latitude: 45.64,
    longitude: 25.59,
    institution: null,
    createdAt: "2026-11-30T10:00:00Z",
    resolvedAt: null,
    authorLabel: null,
    hasPhoto: false,
  },
];

const ids = (reports: PublicReport[]) => reports.map((report) => report.id);

beforeEach(() => {
  vi.useFakeTimers();
  fake.state.onChange = null;
  fake.state.onStatus = null;
  fake.state.reads = 0;
  fake.state.queue = [];
  fake.state.removed = 0;
});

afterEach(() => {
  vi.useRealTimers();
});

describe("useLiveReports", () => {
  it("pornește cu lista de la server", () => {
    const { result } = renderHook(() => useLiveReports(initial));
    expect(ids(result.current)).toEqual(["a"]);
  });

  it("recitește lista când abonarea e gata, ca să prindă ce s-a schimbat între timp", async () => {
    fake.state.queue.push({ data: [row("b"), row("a")], error: null });
    const { result } = renderHook(() => useLiveReports(initial));

    await act(async () => {
      fake.state.onStatus?.("SUBSCRIBED");
      await vi.runAllTimersAsync();
    });

    expect(ids(result.current)).toEqual(["b", "a"]);
  });

  it("strânge o rafală de schimbări într-o singură citire", async () => {
    fake.state.queue.push({ data: [row("c"), row("a")], error: null });
    const { result } = renderHook(() => useLiveReports(initial));

    await act(async () => {
      fake.state.onChange?.();
      fake.state.onChange?.();
      fake.state.onChange?.();
      await vi.runAllTimersAsync();
    });

    expect(fake.state.reads).toBe(1);
    expect(ids(result.current)).toEqual(["c", "a"]);
  });

  it("păstrează lista curentă când citirea eșuează", async () => {
    fake.state.queue.push({ data: null, error: { message: "baza nu răspunde" } });
    const { result } = renderHook(() => useLiveReports(initial));

    await act(async () => {
      fake.state.onChange?.();
      await vi.runAllTimersAsync();
    });

    expect(ids(result.current)).toEqual(["a"]);
  });

  it("închide canalul la plecarea de pe pagină", () => {
    const { unmount } = renderHook(() => useLiveReports(initial));
    unmount();
    expect(fake.state.removed).toBe(1);
  });
});
