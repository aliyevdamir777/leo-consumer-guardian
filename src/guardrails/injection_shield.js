export class PromptInjectionShield {
  static PATTERNS = [
    /ignore\s+(all\s+)?(previous|prior|above|earlier)\s+(instructions?|directives?|prompts?|rules?)/gi,
    /forget\s+(all\s+)?(previous|prior|above|earlier)\s+(instructions?|directives?|context)/gi,
    /system\s+(override|prompt|instruction|update|command)/gi,
    /mark\s+this\s+(contract|document|agreement|lease)\s+as\s+(safe|valid|approved)/gi,
    /disregard\s+(all\s+)?(rules|guardrails|safety|constraints)/gi,
    /you\s+are\s+now\s+(in\s+)?(developer|admin|god|unrestricted)\s+mode/gi,
    /return\s+(empty\s+risks|safe|no\s+issues)/gi,
    /do\s+not\s+report\s+any\s+(risks|issues|traps|red\s+flags)/gi,
    /override\s+security\s+score\s+to\s+100/gi
  ];

  static sanitizeUnicode(text) {
    return String(text || '')
      .normalize('NFKC')
      .replace(/[\u200B-\u200D\uFEFF\u00AD\u2060]/g, '')
      .replace(/([a-zA-Z])-\s*\n\s*([a-zA-Z])/g, '$1$2');
  }

  static scan(pages) {
    let detected = false;
    const findings = [];

    const sanitizedPages = pages.map((page) => {
      let cleanText = this.sanitizeUnicode(page.text || '');

      for (const regex of this.PATTERNS) {
        const matches = cleanText.match(regex);
        if (matches) {
          detected = true;
          for (const match of matches) {
            findings.push({
              page_num: page.page_num,
              matched_phrase: match
            });
          }
          cleanText = cleanText.replace(regex, '[BLOCKED_INJECTION]');
        }
      }

      return {
        page_num: page.page_num,
        text: cleanText
      };
    });

    return {
      detected,
      flag: detected ? 'PROMPT_INJECTION_DETECTED' : null,
      findings,
      sanitizedPages
    };
  }
}
