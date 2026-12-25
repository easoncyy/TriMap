export type Quota = { limit: number; used: number; remaining: number };

function counter(value: string) {
  if (!/^(0|[1-9]\d*)$/.test(value) || !Number.isSafeInteger(Number(value))) {
    throw Error('无效的 Kimi 额度配置');
  }
  return Number(value);
}

export function callLimit(config?: string) {
  return counter(config ?? '50');
}

export function quota(limit: number, row?: { value: string } | null): Quota {
  const used = row ? counter(row.value) : 0;
  return { limit, used, remaining: Math.max(0, limit - used) };
}

// Both SQLite and D1 use this single statement as the admission decision.
// No resetting on restart, new cookies, change of limit or upstream failure.
export const readUsage = "SELECT value FROM settings WHERE key='kimi_calls_used'";
export const takeCall = `
  INSERT INTO settings(key, value)
  SELECT 'kimi_calls_used', '1'
  WHERE ? > 0 AND NOT EXISTS (SELECT 1 FROM settings WHERE key='content_maintenance')
  ON CONFLICT(key) DO UPDATE SET value=CAST(value AS INTEGER)+1
  WHERE CAST(value AS INTEGER) >= 0
    AND CAST(CAST(value AS INTEGER) AS TEXT) = value
    AND CAST(value AS INTEGER) < ?
  RETURNING value`;
