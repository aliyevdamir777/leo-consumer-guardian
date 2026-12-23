export class PIIVaultRedactor {
  /**
   * Локальное маскирование PII в браузере (Client-Side DLP / Zero-Leakage).
   * Кеширует сущности в Map, чтобы одинаковые имена/адреса получали единый токен
   * по всему документу (критично для точного совпадения в EvidenceValidator).
   */
  static redactPages(pages) {
    const entityToToken = new Map();
    const tokenMap = {};
    const counters = { PERSON: 0, ID: 0, EMAIL: 0, PHONE: 0, ADDRESS: 0 };

    const getOrCreateToken = (category, rawValue) => {
      const normalized = rawValue.trim();
      const cacheKey = `${category}:${normalized.toLowerCase()}`;
      if (entityToToken.has(cacheKey)) {
        return entityToToken.get(cacheKey);
      }
      counters[category] += 1;
      const token = `[${category}_${counters[category]}]`;
      entityToToken.set(cacheKey, token);
      tokenMap[token] = normalized;
      return token;
    };

    const patterns = [
      // SSN / Tax ID (123-45-6789)
      { category: 'ID', regex: /\b\d{3}-\d{2}-\d{4}\b/g },
      // Email
      { category: 'EMAIL', regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g },
      // US Phone
      { category: 'PHONE', regex: /(?:\+1[-.\s]?)?\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}\b/g },
      // Street Address
      {
        category: 'ADDRESS',
        regex: /\b\d{1,5}\s+[A-Z][a-zA-Z0-9\s]+(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Drive|Dr|Lane|Ln)\b(?:,\s*(?:Apt|Suite|Unit|#)\s*[A-Za-z0-9-]+)?(?:,\s*[A-Za-z\s]+,\s*[A-Z]{2}\s*\d{5})?/g
      }
    ];

    const knownNames = new Set();
    const roleNameRegex = /\b(?:Tenant|Landlord|Employee|Employer|Customer|Client|Subscriber|Signed by|Name)\s*:\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})\b/g;

    for (const p of pages) {
      let match;
      while ((match = roleNameRegex.exec(p.text)) !== null) {
        knownNames.add(match[1].trim());
      }
    }

    const redactedPages = pages.map((page) => {
      let text = page.text;

      for (const fullName of knownNames) {
        const token = getOrCreateToken('PERSON', fullName);
        const escaped = fullName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        text = text.replace(new RegExp(`\\b${escaped}\\b`, 'g'), token);
      }

      for (const { category, regex } of patterns) {
        text = text.replace(regex, (match) => getOrCreateToken(category, match));
      }

      return {
        page_num: page.page_num,
        text
      };
    });

    const redactedFullText = redactedPages
      .map((p) => `[PAGE ${p.page_num}]\n${p.text}`)
      .join('\n\n');

    return { redactedPages, redactedFullText, tokenMap };
  }
}
