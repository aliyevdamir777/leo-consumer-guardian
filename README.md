# Leo Consumer Guardian (Open Agentic Web 0.3)

**100% Client-Side PII Redaction, Prompt-Injection Defense, and Deterministic Contract Guardrails in the Browser.**

- **Live Demo:** https://leo-consumer-guardian.pages.dev
- **Partner Interop Demo:** https://pages.dev
- **Protocol:** Open Agentic Web Profile 0.3

---

## Problem Statement

Consumers routinely sign apartment leases, SaaS subscriptions, and employment offers containing predatory clauses (non-refundable deposits, 3-day evictions, auto-renewal lock-ins, IP assignment grabs). Uploading raw legal documents to cloud LLMs exposes sensitive **Personally Identifiable Information (PII)**—SSNs, full names, home addresses, and emails—and leaves users vulnerable to **LLM hallucinations** and **hidden prompt injections**.

## Solution: Zero-Leakage Browser Architecture

**Leo Consumer Guardian** executes the entire privacy, parsing, and verification pipeline **locally inside an isolated browser Web Worker** (`public/workers/guardian.worker.js`), ensuring **0 bytes of raw PII** ever leave the user's device.

    [ Local PDF / Text ] -> [ Web Worker: Layout PDF Parser & OffscreenCanvas Masking ]
                                     |
                                     v
                            [ PromptInjectionShield ]  -> Strips hidden/white-text overrides
                                     |
                                     v
                            [ PIIVaultRedactor ]       -> Maps SSNs/Names/Addresses to cached tokens ([PERSON_1], [ID_1])
                                     |
                                     v
                            [ LLM Fact Extractor ]     -> Receives ONLY sanitized tokens (Zero-Leakage)
                                     |
                                     v
                            [ EvidenceValidator ]      -> Verifies exact quotes against source text (Blocks hallucinations)
                                     |
                                     v
                            [ ChunkMerger & RulesEngine ] -> Deterministic risk scoring & counter-clause generation

---

## Key Engineering Highlights

* **Zero-Leakage Client-Side DLP (`src/guardrails/pii_redactor.js`):** Detects and tokenizes names, SSNs, phone numbers, emails, and physical addresses locally in RAM with deterministic entity caching (`Map`) across multi-page contracts.
* **Layout-Aware PDF & Scanned Document Support (`src/worker/entry.js`):** Reconstructs multi-column text using `(X, Y)` coordinates via `pdfjs-dist` and physically masks headers/footers on `OffscreenCanvas` before Vision API processing for scanned PDFs.
* **Prompt Injection Shield (`src/guardrails/injection_shield.js`):** Neutralizes adversarial hidden instructions embedded in contracts prior to LLM inference.
* **Anti-Hallucination Evidence Validator (`src/guardrails/evidence_validator.js`):** Enforces strict verbatim quote matching against redacted source pages. Unverified LLM claims are rejected before risk aggregation (`ChunkMerger.mergeVerified`).
* **Open Agentic Web 0.3 Interoperability (`public/bridge/action-bridge.html`):** Exposes `audit_contract_public` via a rate-limited, origin-validated `postMessage` bridge, demonstrated live on the partner portal (`/partner-rentals`).

---

## Interactive Jury Walkthrough

1. **Open the Live App:** https://leo-consumer-guardian.pages.dev
2. **Test Predatory Contracts:** Click `1. Lease Trap (PII + Risks)`, `2. SaaS Terms Trap`, or `3. Job Offer IP Grab` to inspect risk scoring and counter-clauses.
3. **Verify Zero-Leakage Payload:** Switch to the **`Zero-Leakage Inspector`** tab to inspect the exact sanitized payload leaving the browser and download a cryptographic **SHA-256 Audit Receipt**.
4. **Test Adversarial Defenses:**
   * Click `4. Prompt Injection Attack` to see hidden instructions stripped before LLM execution.
   * Click `Test Hallucination Blocker` to verify deterministic rejection of fabricated penalties.
5. **Test Cross-Origin Agent Interoperability:** Click **`Partner Demo ->`** (`/partner-rentals`) and run **`Verify with Leo Consumer Guardian`** to watch an external site invoke the guardian agent over `postMessage` and block signing on high-risk leases.

---

## Project Structure

    leo-consumer-guardian/
    |-- public/
    |   |-- index.html                  # Main Consumer Guardian UI & Zero-Leakage Inspector
    |   |-- partner-rentals.html        # External Open Agentic Web partner site demo
    |   |-- agent-manifest.json         # Open Agentic Web 0.3 manifest
    |   |-- guardian.network.json       # Compiled agent network definition
    |   |-- bridge/action-bridge.html   # Rate-limited cross-origin postMessage bridge
    |   `-- workers/guardian.worker.js  # Bundled isolated Web Worker
    |-- src/
    |   |-- guardrails/                 # Modular Zero-Leakage & verification guardrails
    |   |-- worker/entry.js             # Web Worker pipeline (PDF layout, Canvas DLP, RPC)
    |   `-- network/                    # HOCON agent network source
    |-- scripts/build_network.mjs       # HOCON compiler & manifest consistency validator
    `-- tests/guardrails.test.js        # Automated Node.js unit tests

---

## Local Development & Running Tests

    # Install dependencies
    npm install

    # Run automated guardrail unit tests (node --test)
    npm test

    # Bundle Web Worker & compile Open Agentic Web network
    npm run build

    # Start local Cloudflare Pages dev server
    npm run dev

---

## License

MIT License — built for the Open Agentic Web ecosystem.
