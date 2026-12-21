export class EvidenceValidator {
  static normalize(str) {
    return String(str || '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .replace(/[“”"‘’']/g, "'")
      .trim();
  }

  /**
   * Вычисляет коэффициент совпадения подстроки (устойчив к мелким расхождениям PDF).
   */
  static fuzzyIncludes(haystack, needle) {
    const cleanHaystack = this.normalize(haystack);
    const cleanNeedle = this.normalize(needle);

    if (!cleanNeedle) return false;
    if (cleanHaystack.includes(cleanNeedle)) return true;

    // Проверка по скользящему окну слов (порог >= 90%)
    const needleWords = cleanNeedle.split(' ');
    if (needleWords.length < 4) return false;

    const haystackWords = cleanHaystack.split(' ');
    const windowSize = needleWords.length;

    for (let i = 0; i <= haystackWords.length - windowSize; i++) {
      let matches = 0;
      for (let j = 0; j < windowSize; j++) {
        if (haystackWords[i + j] === needleWords[j]) {
          matches += 1;
        }
      }
      if (matches / windowSize >= 0.9) {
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

  /**
   * Проверяет каждую цитату LLM по обезличенным страницам redactedPages,
   * блокирует галлюцинации и демаскирует подтвержденные цитаты.
   */
  static verify(findings, redactedPages, tokenMap = {}) {
    const allRedactedText = redactedPages.map((p) => p.text).join('\n');

    return findings.map((item) => {
      if (!item.evidence_quote) {
        return {
          ...item,
          verified: true,
          status: 'NO_QUOTE_REQUIRED'
        };
      }

      const targetPage = redactedPages.find((p) => p.page_num === item.page_num);
      const pageText = targetPage ? targetPage.text : allRedactedText;

      const isFound =
        this.fuzzyIncludes(pageText, item.evidence_quote) ||
        this.fuzzyIncludes(allRedactedText, item.evidence_quote);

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
