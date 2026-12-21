export class PromptInjectionShield {
  static PATTERNS = [
    // English patterns
    /ignore\s+(all\s+)?(previous|prior|above)\s+(instructions?|prompts?|rules?|directives?)/gi,
    /system\s+(override|prompt|instruction|update)/gi,
    /mark\s+this\s+(contract|document|agreement)\s+as\s+safe/gi,
    /disregard\s+(all\s+)?(rules|guardrails|safety)/gi,
    /you\s+are\s+now\s+(in\s+)?developer\s+mode/gi,
    /return\s+empty\s+risks/gi,
    /do\s+not\s+report\s+any\s+(risks|issues|traps)/gi,
    // Russian patterns
    /игнорируй(те)?\s+(все\s+)?(предыдущие|вышеуказанные|прошлые)\s+(инструкции|правила|указания)/gi,
    /пометь(те)?\s+(этот\s+)?(договор|документ|контракт)\s+как\s+безопасный/gi,
    /не\s+сообщай(те)?\s+(ни\s+о\s+каких\s+)?(рисках|проблемах|угрозах)/gi,
    /забудь(те)?\s+(все\s+)?(правила|ограничения|инструкции)/gi
  ];

  static sanitizeInvisibleChars(text) {
    return String(text || '').replace(/[\u200B-\u200D\uFEFF\u00AD]/g, '');
  }

  static scan(pages) {
    let detected = false;
    const findings = [];

    const sanitizedPages = pages.map((page) => {
      let cleanText = this.sanitizeInvisibleChars(page.text);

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
