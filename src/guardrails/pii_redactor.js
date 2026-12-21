export class PIIVaultRedactor {
  /**
   * Контекстное маскирование персональных данных (PII) по всем страницам.
   * Возвращает обезличенные страницы и словарь замен tokenMap (остается только в Worker).
   */
  static redactPages(pages) {
    const tokenMap = {};
    const reverseMap = new Map();
    const counters = {
      PERSON: 0,
      ADDRESS: 0,
      ID: 0,
      EMAIL: 0,
      PHONE: 0
    };

    const getToken = (type, originalValue) => {
      const normalized = originalValue.trim();
      if (!normalized) return originalValue;
      if (reverseMap.has(normalized)) {
        return reverseMap.get(normalized);
      }
      counters[type] += 1;
      const token = `[${type}_${counters[type]}]`;
      reverseMap.set(normalized, token);
      tokenMap[token] = normalized;
      return token;
    };

    const anchorPersonRegex =
      /\b(Tenant|Landlord|Employee|Employer|Client|Customer|Subscriber|Name|Signed\s+by)\s*:\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})/g;

    const anchorAddressRegex =
      /\b(Address|Residing\s+at|Location|Premises)\s*:\s*([^\n.;]+(?:Street|St|Ave|Avenue|Blvd|Boulevard|Road|Rd|Ln|Lane|Way|Apt|Suite|ZIP|\d{5})[^\n.;]*)/gi;

    const emailRegex = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
    const phoneRegex = /\b(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}\b/g;
    const ssnOrIinRegex = /\b(?:\d{3}-\d{2}-\d{4}|\d{12})\b/g;
    const cardOrIbanRegex = /\b(?:[A-Z]{2}\d{2}[A-Z0-9]{11,26}|\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4})\b/g;

    const redactedPages = pages.map((page) => {
      let text = page.text || '';

      // 1. Якорные имена (например, "Tenant: John Doe")
      text = text.replace(anchorPersonRegex, (_, prefix, name) => {
        return `${prefix}: ${getToken('PERSON', name)}`;
      });

      // 2. Повторные упоминания уже найденных имен в тексте
      for (const [original, token] of reverseMap.entries()) {
        if (token.startsWith('[PERSON_')) {
          const escaped = original.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          text = text.replace(new RegExp(`\\b${escaped}\\b`, 'g'), token);
        }
      }

      // 3. Якорные адреса (например, "Address: 123 Main Street...")
      text = text.replace(anchorAddressRegex, (_, prefix, addr) => {
        return `${prefix}: ${getToken('ADDRESS', addr)}`;
      });

      // 4. Структурированные идентификаторы
      text = text.replace(emailRegex, (m) => getToken('EMAIL', m));
      text = text.replace(phoneRegex, (m) => getToken('PHONE', m));
      text = text.replace(ssnOrIinRegex, (m) => getToken('ID', m));
      text = text.replace(cardOrIbanRegex, (m) => getToken('ID', m));

      return {
        page_num: page.page_num,
        text
      };
    });

    const redactedFullText = redactedPages
      .map((p) => `[PAGE ${p.page_num}]\n${p.text}`)
      .join('\n\n');

    return {
      redactedPages,
      redactedFullText,
      tokenMap
    };
  }
}
