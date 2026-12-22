(() => {
  if (window.top !== window.self) return;

  const BRIDGE_ORIGIN = 'https://leo-consumer-guardian.pages.dev';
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

  function showOverlay(result, errorMsg = null) {
    const existing = document.getElementById('leo-guardian-ext-overlay');
    if (existing) existing.remove();

    const box = document.createElement('div');
    box.id = 'leo-guardian-ext-overlay';
    box.style.cssText = `
      position: fixed; bottom: 24px; right: 24px; z-index: 2147483647;
      width: 390px; max-width: calc(100vw - 48px);
      background: #0f172a; color: #f8fafc;
      border: 1px solid rgba(99, 102, 241, 0.5);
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
      const badgeColor = isDanger ? '#e11d48' : result.overallRisk === 'CAUTION' ? '#f59e0b' : '#10b981';
      const risksHtml = result.risks.length
        ? `<ul style="margin:10px 0 0; padding-left:16px; font-size:12px; color:#ffe4e6; line-height:1.5;">
            ${result.risks.map(r => `<li style="margin-bottom:6px;"><strong>${r.title}:</strong> ${r.explanation}</li>`).join('')}
           </ul>`
        : `<p style="margin:10px 0 0; font-size:12px; color:#6ee7b7;">No critical traps detected on this page.</p>`;

      box.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
          <strong style="font-size:14px; color:#e0e7ff;">🛡️ Leo Consumer Guardian</strong>
          <button id="leo-ext-close" style="background:none; border:none; color:#94a3b8; cursor:pointer; font-size:16px;">✕</button>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; background:#020617; padding:10px 14px; border-radius:10px; border:1px solid #1e293b;">
          <div>
            <div style="font-size:11px; color:#94a3b8;">Safety Score (${result.profile})</div>
            <div style="font-size:22px; font-weight:800;">${result.safetyScore}/100</div>
          </div>
          <span style="background:${badgeColor}; color:#fff; padding:4px 10px; border-radius:999px; font-size:11px; font-weight:800;">
            ${result.overallRisk}
          </span>
        </div>
        <div style="font-size:11.5px; color:#34d399; margin-top:8px;">
          ✓ Masked ${result.redactedPIICount} PII item(s) locally in Web Worker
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
    triggerBtn.textContent = '⏳ Auditing Page...';

    // Wait briefly if bridge iframe just mounted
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
    } else {
      showOverlay({ profile, ...response.result });
    }
  }

  function injectGuardButtons() {
    const candidates = document.querySelectorAll('button, input[type="submit"], a[role="button"]');
    const keywords = /(i agree|accept|sign|continue|agree &|подписать|согласен|принять)/i;

    candidates.forEach((el) => {
      if (el.dataset.leoGuarded) return;
      const label = (el.innerText || el.value || '').trim();
      if (!label || label.length > 45 || !keywords.test(label)) return;
      if (el.id === 'btn-verify-leo' || el.id === 'btn-sign-lease') return;

      el.dataset.leoGuarded = 'true';
      const shieldBtn = document.createElement('button');
      shieldBtn.type = 'button';
      shieldBtn.textContent = '🛡️ Audit with Leo';
      shieldBtn.style.cssText = `
        margin-left: 8px; padding: 6px 12px; border-radius: 8px;
        background: #4f46e5; color: #fff; border: 1px solid rgba(255,255,255,0.2);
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
