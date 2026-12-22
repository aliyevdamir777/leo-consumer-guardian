(() => {
  if (window.top !== window.self) return;

  const BRIDGE_ORIGIN = 'https://pages.dev';
  const BRIDGE_URL = `${BRIDGE_ORIGIN}/bridge/action-bridge.html`;

  let bridgeFrame = null;
  let bridgeReady = false;
  const pendingCalls = new Map();

  function ensureBridge() {
    if (bridgeFrame) return;
    bridgeFrame = document.createElement('iframe');
    bridgeFrame.src = BRIDGE_URL;
    bridgeFrame.style.display = 'none';
    document.body.appendChild(bridgeFrame);
  }

  window.addEventListener('message', (event) => {
    if (event.origin !== BRIDGE_ORIGIN) return;
    const data = event.data;
    if (!data || data.source !== 'LEO_GUARDIAN_BRIDGE') return;

    if (data.ready) {
      bridgeReady = true;
      return;
    }

    if (data.callId && pendingCalls.has(data.callId)) {
      const resolve = pendingCalls.get(data.callId);
      pendingCalls.delete(data.callId);
      resolve(data);
    }
  });

  function detectProfile(text) {
    const lower = text.toLowerCase();
    if (lower.includes('landlord') || lower.includes('tenant') || lower.includes('lease') || lower.includes('eviction')) {
      return 'APARTMENT_LEASE';
    }
    if (lower.includes('employer') || lower.includes('employee') || lower.includes('non-compete') || lower.includes('salary')) {
      return 'EMPLOYMENT_OFFER';
    }
    return 'SAAS_SUBSCRIPTION';
  }

  function scanLocalPageClauses(text) {
    const heuristics = [
      {
        regex: /(auto-?renew|automatically\s+renew|automatic\s+renewal)/i,
        title: 'Auto-Renewal Clause Detected',
        explanation: 'This page mentions automatic subscription or contract renewal.',
        penalty: 15
      },
      {
        regex: /(non-?refundable|no\s+refunds?|all\s+fees\s+are\s+final)/i,
        title: 'Strict No-Refund Terms',
        explanation: 'Payments may not be refunded once charged.',
        penalty: 15
      },
      {
        regex: /(binding\s+arbitration|class\s+action\s+waiver|waive\s+.*class\s+action)/i,
        title: 'Mandatory Arbitration / Class Action Waiver',
        explanation: 'Restricts your ability to bring disputes in public court.',
        penalty: 15
      },
      {
        regex: /(sell\s+.*personal\s+data|train\s+ai\s+models|third-?party\s+advertisers)/i,
        title: 'Broad Data Sharing / AI Training Rights',
        explanation: 'Page references sharing user data with third parties or AI models.',
        penalty: 20
      }
    ];

    const found = [];
    let penaltySum = 0;
    for (const h of heuristics) {
      if (h.regex.test(text)) {
        found.push({ title: h.title, explanation: h.explanation });
        penaltySum += h.penalty;
      }
    }
    return { found, penaltySum };
  }

  function showOverlay(result, errorMsg = null) {
    const existing = document.getElementById('leo-guardian-ext-overlay');
    if (existing) existing.remove();

    const box = document.createElement('div');
    box.id = 'leo-guardian-ext-overlay';
    box.style.cssText = `
      position: fixed; top: 24px; right: 24px; z-index: 2147483647;
      width: 400px; max-width: calc(100vw - 48px);
      background: rgba(15, 23, 42, 0.96); backdrop-filter: blur(12px);
      color: #f8fafc; border: 1px solid rgba(99, 102, 241, 0.55);
      border-radius: 16px; padding: 20px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      box-shadow: 0 20px 50px rgba(0,0,0,0.65);
    `;

    if (errorMsg) {
      box.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
          <strong style="color:#fda4af; font-size:14px;">🛡️ Leo Consumer Guardian</strong>
          <button id="leo-ext-close" style="background:none; border:none; color:#94a3b8; cursor:pointer; font-size:16px;">✕</button>
        </div>
        <p style="font-size:12.5px; color:#fecdd3; margin:0;">${errorMsg}</p>
      `;
    } else {
      const isDanger = result.overallRisk === 'DANGER';
      const isCaution = result.overallRisk === 'CAUTION';
      const badgeColor = isDanger ? '#e11d48' : isCaution ? '#d97706' : '#059669';
      const risksHtml = result.risks.length
        ? `<ul style="margin:12px 0 0; padding-left:16px; font-size:12px; color:#fde68a; line-height:1.5;">
            ${result.risks.map(r => `<li style="margin-bottom:6px;"><strong>${r.title}:</strong> ${r.explanation}</li>`).join('')}
           </ul>`
        : `<p style="margin:12px 0 0; font-size:12px; color:#6ee7b7;">No critical traps detected on this page.</p>`;

      box.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
          <strong style="font-size:14px; color:#e0e7ff;">🛡️ Leo Consumer Guardian</strong>
          <button id="leo-ext-close" style="background:none; border:none; color:#94a3b8; cursor:pointer; font-size:16px;">✕</button>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; background:#020617; padding:12px 14px; border-radius:10px; border:1px solid #1e293b;">
          <div>
            <div style="font-size:11px; color:#94a3b8;">Safety Score (${result.profile})</div>
            <div style="font-size:24px; font-weight:800;">${result.safetyScore}/100</div>
          </div>
          <span style="background:${badgeColor}; color:#fff; padding:4px 12px; border-radius:999px; font-size:11px; font-weight:800;">
            ${result.overallRisk}
          </span>
        </div>
        <div style="font-size:11.5px; color:#34d399; margin-top:8px;">
          ✓ Zero-Leakage Worker masked ${result.redactedPIICount} PII item(s) locally
        </div>
        ${risksHtml}
      `;
    }

    document.body.appendChild(box);
    document.getElementById('leo-ext-close').addEventListener('click', () => box.remove());
  }

  async function runPageAudit(triggerBtn) {
    ensureBridge();
    const origText = triggerBtn.textContent;
    triggerBtn.disabled = true;
    triggerBtn.textContent = '⏳ Auditing...';

    if (!bridgeReady) {
      await new Promise((r) => setTimeout(r, 700));
    }

    const pageText = (document.body.innerText || '').slice(0, 45000);
    const profile = detectProfile(pageText);
    const callId = crypto.randomUUID();

    const response = await new Promise((resolve) => {
      const timer = setTimeout(() => {
        pendingCalls.delete(callId);
        resolve({ ok: false, error: 'Bridge timeout — please try again.' });
      }, 15000);

      pendingCalls.set(callId, (res) => {
        clearTimeout(timer);
        resolve(res);
      });

      bridgeFrame.contentWindow.postMessage(
        {
          source: 'OAW_CALLER',
          callId,
          tool: 'audit_contract_public',
          args: { contract_text: pageText, profile }
        },
        BRIDGE_ORIGIN
      );
    });

    triggerBtn.disabled = false;
    triggerBtn.textContent = origText;

    if (!response.ok) {
      showOverlay(null, response.error);
      return;
    }

    const merged = { profile, ...response.result };
    if (merged.risks.length === 0) {
      const localScan = scanLocalPageClauses(pageText);
      if (localScan.found.length > 0) {
        merged.risks = localScan.found;
        merged.safetyScore = Math.max(20, merged.safetyScore - localScan.penaltySum);
        merged.overallRisk = merged.safetyScore < 60 ? 'DANGER' : 'CAUTION';
      }
    }

    showOverlay(merged);
  }

  function injectGuardButtons() {
    const candidates = document.querySelectorAll('button, input[type="submit"], a[role="button"]');
    const keywords = /^(i agree|accept(\s+all)?|sign(\s+now|\s+lease|\s+contract)?|agree\s*&.*|подписать|согласен|принять(\s+все)?)$/i;

    candidates.forEach((el) => {
      if (el.dataset.leoGuarded) return;
      const label = (el.innerText || el.value || '').trim();
      if (!label || label.length > 26 || label.includes('?') || !keywords.test(label)) return;
      if (el.id === 'btn-verify-leo' || el.id === 'btn-sign-lease') return;

      el.dataset.leoGuarded = 'true';
      const shieldBtn = document.createElement('button');
      shieldBtn.type = 'button';
      shieldBtn.textContent = '🛡️ Audit with Leo';
      shieldBtn.style.cssText = `
        margin-left: 8px; padding: 6px 12px; border-radius: 8px;
        background: #4f46e5; color: #fff; border: 1px solid rgba(255,255,255,0.25);
        font-size: 12px; font-weight: 600; cursor: pointer; vertical-align: middle;
        box-shadow: 0 2px 8px rgba(79,70,229,0.35);
      `;
      shieldBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        runPageAudit(shieldBtn);
      });

      el.insertAdjacentElement('afterend', shieldBtn);
    });
  }

  injectGuardButtons();
  const observer = new MutationObserver(() => injectGuardButtons());
  observer.observe(document.body, { childList: true, subtree: true });
})();
