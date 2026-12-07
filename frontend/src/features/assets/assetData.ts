import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import type { Asset, DividendHistory, Point } from "../../lib/types";

type Entry<T> = {
  promise: Promise<T>;
  data?: T;
  receivedAt?: number;
};

function assetData<T>(suffix: string) {
  const entries = new Map<string, Entry<T>>();
  const maxAge = 30_000;

  function peek(key: string) {
    const entry = entries.get(key);
    if (entry?.receivedAt && Date.now() - entry.receivedAt < maxAge)
      return entry.data;
  }

  function load(key: string, id: string, refresh = false) {
    const existing = entries.get(key);
    if (existing && (!existing.receivedAt || (!refresh && peek(key)))) {
      entries.delete(key);
      entries.set(key, existing);
      return existing.promise;
    }

    // Keep only recent visits and share requests across prefetch and navigation.
    const entry: Entry<T> = {
      promise: api<T>(`/assets/${encodeURIComponent(id)}/${suffix}`).then(
        (data) => {
          entry.data =
            refresh &&
            existing?.data !== undefined &&
            JSON.stringify(existing.data) === JSON.stringify(data)
              ? existing.data
              : data;
          entry.receivedAt = Date.now();
          return entry.data;
        },
        (error) => {
          if (entries.get(key) === entry) entries.delete(key);
          throw error;
        },
      ),
    };
    entries.delete(key);
    entries.set(key, entry);
    if (entries.size > 12) {
      const oldest = entries.keys().next();
      if (!oldest.done) entries.delete(oldest.value);
    }
    return entry.promise;
  }

  return { load, peek };
}

const history = assetData<Point[]>("history?reinvest=true");
const dividends = assetData<DividendHistory>("dividends");

function assetKey(asset: Asset) {
  return JSON.stringify([
    asset.id,
    asset.data_revision,
    asset.last_date,
    asset.last_value,
    asset.points,
  ]);
}

export function prepareAssetData(asset: Asset) {
  const key = assetKey(asset);
  void history.load(key, asset.id).catch(() => undefined);
  if (asset.category === "stock")
    void dividends.load(key, asset.id).catch(() => undefined);
}

function useAssetData<T>(
  asset: Asset,
  cache: ReturnType<typeof assetData<T>>,
  enabled = true,
  poll = false,
) {
  const key = assetKey(asset);
  const { id } = asset;
  const [result, setResult] = useState(() => ({
    key,
    data: enabled ? cache.peek(key) : undefined,
    error: "",
  }));
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    function load(refresh = false) {
      cache
        .load(key, id, refresh)
        .then((data) => {
          if (!active) return;
          setResult((previous) =>
            previous.key === key && !previous.error && previous.data === data
              ? previous
              : { key, data, error: "" },
          );
        })
        .catch((error: Error) => {
          if (active)
            setResult((previous) => ({
              key,
              data: previous.key === key ? previous.data : undefined,
              error: error.message,
            }));
        });
    }
    load();
    const timer = poll ? setInterval(() => load(true), 15_000) : undefined;
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [cache, enabled, id, key, poll]);
  return enabled && result.key === key
    ? result
    : { data: undefined, error: "" };
}

export function useAssetHistory(asset: Asset) {
  return useAssetData(asset, history);
}

export function useDividends(asset: Asset) {
  return useAssetData(asset, dividends, asset.category === "stock", true);
}
