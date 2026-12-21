# 🛡️ Leo Consumer Guardian

**Zero-Knowledge Browser AI Contract Auditor & Deterministic Guardrails Engine.**

Leo Consumer Guardian audits residential leases, SaaS terms of service, and employment offers **100% locally inside a browser Web Worker**. Your personal data (names, SSNs, addresses, emails, card numbers) never leaves your device.

---

## ✨ Key Security Architecture

Unlike standard "Chat with PDF" wrappers that upload sensitive documents to third-party servers and trust raw LLM outputs, Leo enforces a strict **Zero-Knowledge + Deterministic Guardrails** pipeline:

```mermaid
flowchart LR
    A[Local PDF / Text] --> B[Web Worker Sandbox]
    subgraph Browser ["Client Browser (Zero-Knowledge Boundary)"]
        B --> C[PromptInjectionShield]
        C --> D[PIIVaultRedactor]
        D -->|tokenMap stays local| E[(Local Memory)]
    end
    D -->|Sanitized PERSON_1, ID_1| F[LLM Fact Extractor]
    F -->|Raw JSON Facts| G[EvidenceValidator]
    E -->|Unmask Verified Quotes| G
    G --> H[Deterministic RulesEngine]
    H --> I[Safety Score 0-100 & Counter-Clauses]
