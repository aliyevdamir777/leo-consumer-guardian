import test from 'node:test';
import assert from 'node:assert/strict';
import { PIIVaultRedactor, ChunkMerger } from '../src/guardrails/index.js';

test('PIIVaultRedactor consistently caches identical entities across clauses', () => {
  const pages = [
    {
      page_num: 1,
      text: 'Tenant: John Doe\nSSN: 123-45-6789\n1. Deposit paid by John Doe is non-refundable.'
    }
  ];

  const { redactedFullText, tokenMap } = PIIVaultRedactor.redactPages(pages);

  assert.ok(!redactedFullText.includes('John Doe'), 'Name must not leak');
  assert.ok(!redactedFullText.includes('123-45-6789'), 'SSN must not leak');
  assert.equal(tokenMap['[PERSON_1]'], 'John Doe');
  assert.equal(tokenMap['[ID_1]'], '123-45-6789');

  const matches = redactedFullText.match(/\[PERSON_1\]/g) || [];
  assert.equal(matches.length, 2, 'Both occurrences of John Doe must map to [PERSON_1]');
});

test('ChunkMerger prioritizes verified facts over unverified hallucinations', () => {
  const chunk1 = [
    { key: 'late_fee_percent', value: 12, verified: true, evidence_quote: 'late fee equal to 12%' }
  ];
  const chunk2 = [
    { key: 'late_fee_percent', value: 99, verified: false, evidence_quote: 'hallucinated 99%' }
  ];

  const merged = ChunkMerger.mergeVerified([chunk1, chunk2]);
  assert.equal(merged.late_fee_percent.value, 12);
  assert.equal(merged.late_fee_percent.verified, true);
});
