export class ChunkMerger {
  static MIN_KEYS = new Set(['eviction_notice_days']);
  static MAX_KEYS = new Set(['late_fee_percent', 'non_compete_months']);

  /**
   * Детерминированное слияние УЖЕ ПРОВЕРЕННЫХ фактов из параллельных чанков.
   * Вызывается СТРОГО ПОСЛЕ EvidenceValidator, чтобы случайные числа или
   * галлюцинации на границах чанков не перезаписали подтвержденные риски.
   */
  static mergeVerified(verifiedChunkArrays) {
    const mergedMap = {};

    for (const verifiedList of verifiedChunkArrays) {
      if (!Array.isArray(verifiedList)) continue;

      for (const entry of verifiedList) {
        if (!entry || !entry.key) continue;

        if (entry.verified === false && entry.value !== false && entry.value !== null) {
          if (!mergedMap[entry.key]) {
            mergedMap[entry.key] = { ...entry };
          }
          continue;
        }

        const key = entry.key;
        const current = mergedMap[key];
        const val = entry.value;

        if (!current || (current.verified === false && entry.verified !== false)) {
          mergedMap[key] = { ...entry };
          continue;
        }

        if (typeof val === 'boolean') {
          if (val === true && current.value !== true) {
            mergedMap[key] = { ...entry };
          }
          continue;
        }

        if (typeof val === 'number') {
          if (typeof current.value !== 'number') {
            mergedMap[key] = { ...entry };
            continue;
          }

          const shouldReplace = this.MIN_KEYS.has(key)
            ? val < current.value
            : this.MAX_KEYS.has(key)
              ? val > current.value
              : val > current.value;

          if (shouldReplace) {
            mergedMap[key] = { ...entry };
          }
        }
      }
    }

    return mergedMap;
  }
}
