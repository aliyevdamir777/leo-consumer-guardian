export class PIIVaultRedactor {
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
      /(?<![А-Яа-яЁёӘәІіҢңҒғҮүҰұҚқӨөҺһA-Za-z0-9_])(Tenant|Landlord|Employee|Employer|Client|Customer|Subscriber|Name|Signed\s+by|Арендатор|Арендодатель|Работник|Работодатель|Заказчик|Исполнитель|Клиент|ФИО|Подпись)\s*:\s*([А-ЯЁӘІҢҒҮҰҚӨҺA-Z][а-яёәіңғүұқөһa-z]+(?:\s+[А-ЯЁӘІҢҒҮҰҚӨҺA-Z][а-яёәіңғүұқөһa-z]+){1,2})/g;

    const anchorAddressRegex =
      /(?<![А-Яа-яЁёӘәІіҢңҒғҮүҰұҚқӨөҺһA-Za-z0-9_])(Address|Residing\s+at|Location|Premises|Адрес|Проживающий\s+по\s+адресу|Местонахождение|Юридический\s+адрес)\s*:\s*([^\n.;]+(?:Street|St|Ave|Avenue|Blvd|Road|Rd|Ln|Apt|Suite|ZIP|ул\.|улица|пр\.|проспект|мкр\.|микрорайон|д\.|дом|кв\.|квартира|г\.|город|\d{5,6})[^\n.;]*)/gi;

    const emailRegex = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;

    const phoneRegex =
      /(?<!\d)(?:\+7|8|\+?1)[-.\s]?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{2}[-.\s]?\d{2}(?!\d)/g;

    const ssnOrIinRegex = /\b(?:\d{3}-\d{2}-\d{4}|\d{12})\b/g;

    const cardOrIbanRegex =
      /\b(?:KZ[A-Z0-9]{18}|[A-Z]{2}\d{2}[A-Z0-9]{11,26}|\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4})\b/g;

    const redactedPages = pages.map((page) => {
      let text = page.text || '';

      // 1. Якорные имена
      text = text.replace(anchorPersonRegex, (_, prefix, name) => {
        return `${prefix}: ${getToken('PERSON', name)}`;
      });

      // 2. Повторные упоминания имен (от длинных к коротким)
      const sortedPersons = [...reverseMap.entries()]
        .filter(([_, token]) => token.startsWith('[PERSON_'))
        .sort((a, b) => b[0].length - a[0].length);

      for (const [original, token] of sortedPersons) {
        const escaped = original.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const wordBoundaryRegex = new RegExp(
          `(?<![А-Яа-яЁёӘәІіҢңҒғҮүҰұҚқӨөҺһA-Za-z0-9_])${escaped}(?![А-Яа-яЁёӘәІіҢңҒғҮүҰұҚқӨөҺһA-Za-z0-9_])`,
          'g'
        );
        text = text.replace(wordBoundaryRegex, token);
      }

      // 3. Якорные адреса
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
