export class ChunkMerger {
  static MIN_KEYS = new Set(['eviction_notice_days']);
  static MAX_KEYS = new Set(['late_fee_percent', 'non_compete_months']);
  static NUMERIC_KEYS = new Set(['eviction_notice_days', 'late_fee_percent', 'non_compete_months']);

  static coerceValue(key, rawValue) {
    if (rawValue === null || rawValue === undefined) return null;

    if (this.NUMERIC_KEYS.has(key)) {
      if (typeof rawValue === 'number' && !Number.isNaN(rawValue)) return rawValue;
      if (typeof rawValue === 'string') {
        const match = rawValue.match(/-?\d+(\.\d+)?/);
        return match ? parseFloat(match[0]) : null;
      }
      return null;
    }

    if (typeof rawValue === 'boolean') return rawValue;
    if (typeof rawValue === 'string') {
      const lower = rawValue.trim().toLowerCase();
      if (lower === 'true' || lower === 'yes' || lower === '1') return true;
      if (lower === 'false' || lower === 'no' || lower === '0') return false;
    }
    return Boolean(rawValue);
  }

  static merge(chunkResults) {
    const merged = {};

    for (const chunk of chunkResults) {
      if (!chunk || typeof chunk !== 'object') continue;

      for (const [key, entry] of Object.entries(chunk)) {
        if (!entry || typeof entry !== 'object') continue;

        const current = merged[key];
        const val = this.coerceValue(key, entry.value);
        const pageNum =
          typeof entry.page_num === 'number'
            ? entry.page_num
            : parseInt(entry.page_num, 10) || null;

        if (!current) {
          merged[key] = {
            value: val,
            evidence_quote: entry.evidence_quote || null,
            page_num: pageNum
          };
          continue;
        }

        if (typeof val === 'boolean') {
          if (val === true && current.value !== true) {
            merged[key] = {
              value: true,
              evidence_quote: entry.evidence_quote || current.evidence_quote,
              page_num: pageNum ?? current.page_num
            };
          }
          continue;
        }

        if (typeof val === 'number') {
          if (typeof current.value !== 'number') {
            merged[key] = {
              value: val,
              evidence_quote: entry.evidence_quote || null,
              page_num: pageNum
            };
            continue;
          }

          const shouldReplace = this.MIN_KEYS.has(key)
            ? val < current.value
            : this.MAX_KEYS.has(key)
              ? val > current.value
              : val > current.value;

          if (shouldReplace) {
            merged[key] = {
              value: val,
              evidence_quote: entry.evidence_quote || current.evidence_quote,
              page_num: pageNum ?? current.page_num
            };
          }
        }
      }
    }

    return merged;
  }
}
