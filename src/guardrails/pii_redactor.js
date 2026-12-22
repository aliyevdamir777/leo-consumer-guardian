export class PIIVaultRedactor {
  static isValidLuhn(rawNumber) {
    const digits = rawNumber.replace(/\D/g, '');
    if (digits.length < 13 || digits.length > 19) return false;
    if (/^(\d)\1+$/.test(digits)) return false;

    let sum = 0;
    let shouldDouble = false;
    for (let i = digits.length - 1; i >= 0; i--) {
      let digit = parseInt(digits[i], 10);
      if (shouldDouble) {
        digit *= 2;
        if (digit > 9) digit -= 9;
      }
      sum += digit;
      shouldDouble = !shouldDouble;
    }
    return sum % 10 === 0;
  }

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
      if (!normalized || normalized.length < 2) return originalValue;
      if (reverseMap.has(normalized)) {
        return reverseMap.get(normalized);
      }
      counters[type] += 1;
      const token = `[${type}_${counters[type]}]`;
      reverseMap.set(normalized, token);
      tokenMap[token] = normalized;
      return token;
    };

    const colonPersonRegex =
      /\b(Tenant|Landlord|Employee|Employer|Client|Customer|Subscriber|Lessee|Lessor|Name|Signed\s+by)\s*:\s*([A-Z][a-z]+(?:\s+[A-Z]\.?)?(?:\s+[A-Z][a-z]+){1,2})/g;

    const legalClausePersonRegex =
      /\b(?:between|by\s+and\s+between|and)\s+([A-Z][a-z]+(?:\s+[A-Z]\.?)?(?:\s+[A-Z][a-z]+){1,2})(?=\s*\(\s*["“]?(?:Tenant|Landlord|Employee|Employer|Client|Customer|Lessee|Lessor)["”]?\s*\))/g;

    const anchorAddressRegex =
      /\b(Address|Residing\s+at|Location|Premises)\s*:?\s*([^\n.;]+(?:Street|St|Ave|Avenue|Blvd|Boulevard|Road|Rd|Ln|Lane|Way|Dr|Drive|Apt|Suite|ZIP|\d{5})[^\n.;]*)/gi;

    const usStreetAddressRegex =
      /\b\d{1,6}\s+[A-Z0-9][A-Za-z0-9\s.-]{2,35}\s+(?:Street|St|Avenue|Ave|Boulevard|Blvd|Road|Rd|Lane|Ln|Drive|Dr|Way|Court|Ct)\.?(?:,\s*(?:Apt|Suite|Unit|#)\s*[A-Za-z0-9-]+)?(?:,\s*[A-Z][a-zA-Z\s]+,\s*[A-Z]{2}\s+\d{5}(?:-\d{4})?)?/g;

    const emailRegex = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
    const phoneRegex = /\b(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}\b/g;
    const ssnOrIinRegex = /\b(?:\d{3}-\d{2}-\d{4}|\d{12})\b/g;
    const ibanRegex = /\b[A-Z]{2}\d{2}[A-Z0-9]{11,26}\b/g;
    const cardCandidateRegex = /\b(?:\d{4}[-\s]?){3}\d{1,7}\b/g;

    const redactedPages = pages.map((page) => {
      let text = page.text || '';

      text = text.replace(colonPersonRegex, (_, prefix, name) => {
        return `${prefix}: ${getToken('PERSON', name)}`;
      });

      text = text.replace(legalClausePersonRegex, (fullMatch, name) => {
        return fullMatch.replace(name, getToken('PERSON', name));
      });

      for (const [original, token] of reverseMap.entries()) {
        if (token.startsWith('[PERSON_')) {
          const escaped = original.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          text = text.replace(new RegExp(`\\b${escaped}\\b`, 'g'), token);
        }
      }

      text = text.replace(anchorAddressRegex, (_, prefix, addr) => {
        const sep = prefix.includes(':') ? ' ' : ': ';
        return `${prefix}${sep}${getToken('ADDRESS', addr)}`;
      });

      text = text.replace(usStreetAddressRegex, (addr) => {
        return getToken('ADDRESS', addr);
      });

      text = text.replace(emailRegex, (m) => getToken('EMAIL', m));
      text = text.replace(phoneRegex, (m) => getToken('PHONE', m));
      text = text.replace(ssnOrIinRegex, (m) => getToken('ID', m));
      text = text.replace(ibanRegex, (m) => getToken('ID', m));

      text = text.replace(cardCandidateRegex, (m) => {
        return this.isValidLuhn(m) ? getToken('ID', m) : m;
      });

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
