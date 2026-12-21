export class ChunkMerger {
  static MIN_KEYS = new Set(['eviction_notice_days']);
  static MAX_KEYS = new Set(['late_fee_percent', 'non_compete_months']);

  static merge(chunkResults) {
    const merged = {};

    for (const chunk of chunkResults) {
      if (!chunk || typeof chunk !== 'object') continue;

      for (const [key, entry] of Object.entries(chunk)) {
        if (!entry || typeof entry !== 'object') continue;

        const current = merged[key];
        const val = entry.value;

        if (!current) {
          merged[key] = {
            value: val ?? null,
            evidence_quote: entry.evidence_quote || null,
            page_num: entry.page_num ?? null
          };
          continue;
        }

        if (typeof val === 'boolean') {
          if (val === true && current.value !== true) {
            merged[key] = {
              value: true,
              evidence_quote: entry.evidence_quote || current.evidence_quote,
              page_num: entry.page_num ?? current.page_num
            };
          }
          continue;
        }

        if (typeof val === 'number') {
          if (typeof current.value !== 'number') {
            merged[key] = {
              value: val,
              evidence_quote: entry.evidence_quote || null,
              page_num: entry.page_num ?? null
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
              page_num: entry.page_num ?? current.page_num
            };
          }
        }
      }
    }

    return merged;
  }
}
