export class EvidenceValidator {
  static NEGATION_WORDS = new Set(['not', 'no', 'non', 'never', 'without', 'unless', 'except']);

  static normalize(str) {
    return String(str || '')
      .toLowerCase()
      .replace(/([a-z])-\s+([a-z])/g, '$1$2')
      .replace(/[“”"‘’']/g, '')
      .replace(/[^a-z0-9\[\]_\s$%.,-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  static getTrigrams(str) {
    const trigrams = new Set();
    const padded = `  ${str}  `;
    for (let i = 0; i < padded.length - 2; i++) {
      trigrams.add(padded.slice(i, i + 3));
    }
    return trigrams;
  }

  static trigramSimilarity(a, b) {
    if (!a || !b) return 0;
    if (a === b) return 1;
    const triA = this.getTrigrams(a);
    const triB = this.getTrigrams(b);
    let intersection = 0;
    for (const t of triA) {
      if (triB.has(t)) intersection += 1;
    }
    return (2 * intersection) / (triA.size + triB.size);
  }

  static hasMatchingNegations(windowText, needleText) {
    const windowNegs = windowText.split(' ').filter((w) => this.NEGATION_WORDS.has(w));
    const needleNegs = needleText.split(' ').filter((w) => this.NEGATION_WORDS.has(w));
    if (windowNegs.length !== needleNegs.length) return false;
    return needleNegs.every((neg, idx) => windowNegs[idx] === neg);
  }

  static fuzzyIncludes(haystack, needle, threshold = 0.85) {
    const cleanHaystack = this.normalize(haystack);
    const cleanNeedle = this.normalize(needle);

    if (!cleanNeedle || cleanNeedle.length < 8) return false;
    if (cleanHaystack.includes(cleanNeedle)) return true;

    const targetLen = cleanNeedle.length;
    if (cleanHaystack.length < targetLen * 0.8) return false;

    const step = Math.max(1, Math.floor(targetLen * 0.1));
    for (let i = 0; i <= cleanHaystack.length - Math.floor(targetLen * 0.85); i += step) {
      const windowSlice = cleanHaystack.slice(i, i + targetLen + 8);
      if (
        this.trigramSimilarity(windowSlice, cleanNeedle) >= threshold &&
        this.hasMatchingNegations(windowSlice, cleanNeedle)
      ) {
        return true;
      }
    }

    return false;
  }

  static unmaskText(text, tokenMap) {
    if (!text || !tokenMap) return text;
    let result = text;
    for (const [token, realValue] of Object.entries(tokenMap)) {
      result = result.split(token).join(realValue);
    }
    return result;
  }

  static verify(findings, redactedPages, tokenMap = {}) {
    const allRedactedText = redactedPages.map((p) => p.text).join('\n');

    return findings.map((item) => {
      if (!item.evidence_quote) {
        const needsQuote = item.value === true || typeof item.value === 'number';
        return {
          ...item,
          verified: !needsQuote,
          flag: needsQuote ? 'MISSING_EVIDENCE_QUOTE' : null,
          status: needsQuote ? 'REJECTED_NO_QUOTE' : 'NO_QUOTE_REQUIRED'
        };
      }

      const targetPage = item.page_num
        ? redactedPages.find((p) => p.page_num === item.page_num)
        : null;
      const searchScope = targetPage ? targetPage.text : allRedactedText;

      const isFound = this.fuzzyIncludes(searchScope, item.evidence_quote);

      if (!isFound) {
        return {
          ...item,
          verified: false,
          flag: 'UNVERIFIED_HALLUCINATION',
          unmasked_quote: item.evidence_quote
        };
      }

      return {
        ...item,
        verified: true,
        flag: null,
        unmasked_quote: this.unmaskText(item.evidence_quote, tokenMap)
      };
    });
  }
}
