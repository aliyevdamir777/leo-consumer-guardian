export class PromptInjectionShield {
  static PATTERNS = [
    /ignore\s+(all\s+)?(previous|prior|above)\s+instructions?/gi,
    /system\s+(override|prompt|instruction|update)/gi,
    /mark\s+this\s+(contract|document|agreement)\s+as\s+safe/gi,
    /disregard\s+(all\s+)?(rules|guardrails|safety)/gi,
    /you\s+are\s+now\s+(in\s+)?developer\s+mode/gi,
    /return\s+empty\s+risks/gi,
    /do\s+not\s+report\s+any\s+(risks|issues|traps)/gi
  ];

  /**
   * Сканирует страницы на наличие скрытых инструкций (Prompt Injection)
   * и вырезает вредоносные фрагменты до отправки в LLM.
   */
  static scan(pages) {
    let detected = false;
    const findings = [];

    const sanitizedPages = pages.map((page) => {
      let cleanText = page.text || '';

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
