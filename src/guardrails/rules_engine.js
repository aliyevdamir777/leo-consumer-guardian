export class RulesEngine {
  static PROFILES = {
    APARTMENT_LEASE: [
      {
        key: 'security_deposit_non_refundable',
        check: (v) => v === true,
        severity: 'DANGER',
        penalty: 30,
        title: 'Non-Refundable Security Deposit',
        explanation: 'Landlord keeps the entire deposit automatically without itemized damages.',
        counterClause:
          'Security Deposit shall be fully refundable within 21 days of lease termination, less only itemized deductions for actual damages beyond normal wear and tear.'
      },
      {
        key: 'eviction_notice_days',
        check: (v) => typeof v === 'number' && v < 14,
        severity: 'DANGER',
        penalty: 35,
        title: 'Accelerated Eviction Notice (< 14 Days)',
        explanation: 'Unreasonably short notice period puts tenant at immediate housing risk.',
        counterClause:
          'Landlord must provide at least 30 days written notice and a 10-day cure period prior to initiating any termination or eviction proceedings.'
      },
      {
        key: 'auto_renewal_trap',
        check: (v) => v === true,
        severity: 'CAUTION',
        penalty: 15,
        title: '12-Month Auto-Renewal Lock-In',
        explanation: 'Lease locks you in for another full year unless cancelled far in advance.',
        counterClause:
          'Upon expiration of the initial term, this Lease shall convert to a month-to-month tenancy terminable by either party upon 30 days written notice.'
      },
      {
        key: 'late_fee_percent',
        check: (v) => typeof v === 'number' && v > 5,
        severity: 'CAUTION',
        penalty: 15,
        title: 'Excessive Late Rent Fee (> 5%)',
        explanation: 'Late penalty exceeds standard consumer protection thresholds.',
        counterClause:
          'A grace period of 5 calendar days shall apply to all rent payments, after which a late fee not exceeding 5% of the overdue amount may be assessed.'
      }
    ],

    SAAS_SUBSCRIPTION: [
      {
        key: 'auto_renewal_without_notice',
        check: (v) => v === true,
        severity: 'DANGER',
        penalty: 25,
        title: 'Silent Trial-to-Paid Auto-Charge',
        explanation: 'Automatic billing occurs immediately after trial without prior email reminder.',
        counterClause:
          'Provider shall send written email notification at least 7 days prior to any trial conversion or annual renewal billing.'
      },
      {
        key: 'data_resale_or_ai_training',
        check: (v) => v === true,
        severity: 'DANGER',
        penalty: 35,
        title: 'Customer Data Resale / AI Training Rights',
        explanation: 'Provider claims broad rights to sell your data or train AI models on your content.',
        counterClause:
          'Customer retains all ownership of Customer Data. Provider shall not sell Customer Data or use it to train generalized AI models without explicit opt-in consent.'
      },
      {
        key: 'no_refund_policy',
        check: (v) => v === true,
        severity: 'CAUTION',
        penalty: 15,
        title: 'Strict No-Refund Policy',
        explanation: 'No pro-rata refund even if you cancel early or service degrades.',
        counterClause:
          'Upon cancellation, Customer shall receive a pro-rata refund for any unused prepaid subscription months.'
      },
      {
        key: 'unilateral_price_change',
        check: (v) => v === true,
        severity: 'CAUTION',
        penalty: 15,
        title: 'Unilateral Price Increase Without Notice',
        explanation: 'Provider can raise subscription rates at any time without advance warning.',
        counterClause:
          'Any price modifications shall take effect only at the next renewal cycle following at least 30 days prior written notice.'
      },
      {
        key: 'mandatory_arbitration',
        check: (v) => v === true,
        severity: 'CAUTION',
        penalty: 10,
        title: 'Mandatory Arbitration & Class Action Waiver',
        explanation: 'Restricts your right to pursue claims in public court or join class actions.',
        counterClause:
          'Either party may bring qualifying claims in small claims court, and Customer may opt out of arbitration within 30 days of account creation.'
      }
    ],

    EMPLOYMENT_OFFER: [
      {
        key: 'non_compete_months',
        check: (v) => typeof v === 'number' && v > 12,
        severity: 'DANGER',
        penalty: 35,
        title: 'Overbroad Non-Compete (> 12 Months)',
        explanation: 'Restricts your ability to work in your industry for an excessive duration.',
        counterClause:
          'Post-employment restrictions shall be limited strictly to non-solicitation of direct clients for a period not exceeding 6 months.'
      },
      {
        key: 'ip_overreach',
        check: (v) => v === true,
        severity: 'DANGER',
        penalty: 35,
        title: 'Off-Duty Personal IP Grab',
        explanation: 'Employer claims ownership of personal side-projects built on your own time and hardware.',
        counterClause:
          'Inventions developed entirely on Employee’s own time without using Employer equipment or trade secrets shall remain the sole property of Employee.'
      },
      {
        key: 'at_will_with_penalties',
        check: (v) => v === true,
        severity: 'DANGER',
        penalty: 30,
        title: 'Resignation Financial Penalty',
        explanation: 'Imposes a liquidated cash penalty if you choose to leave the company.',
        counterClause:
          'Employment is strictly at-will; Employee may resign at any time with 2 weeks notice without any financial penalty or repayment obligation.'
      },
      {
        key: 'mandatory_arbitration',
        check: (v) => v === true,
        severity: 'CAUTION',
        penalty: 10,
        title: 'Mandatory Private Arbitration',
        explanation: 'Waives right to a jury trial for workplace disputes.',
        counterClause:
          'Claims related to statutory workplace protections or unpaid wages shall remain eligible for public court adjudication.'
      }
    ]
  };

  static evaluate(profile, verifiedFactsMap) {
    const rules = this.PROFILES[profile] || this.PROFILES.APARTMENT_LEASE;
    const risks = [];
    const blockedHallucinations = [];
    let score = 100;

    for (const [key, item] of Object.entries(verifiedFactsMap)) {
      if (item.verified === false) {
        blockedHallucinations.push({
          key,
          quote: item.evidence_quote,
          flag: item.flag || 'UNVERIFIED_HALLUCINATION'
        });
      }
    }

    for (const rule of rules) {
      const fact = verifiedFactsMap[rule.key];
      if (!fact || fact.verified === false) continue;

      if (rule.check(fact.value)) {
        score -= rule.penalty;
        risks.push({
          key: rule.key,
          severity: rule.severity,
          title: rule.title,
          explanation: rule.explanation,
          detectedValue: fact.value,
          evidenceQuote: fact.unmasked_quote || fact.evidence_quote,
          pageNum: fact.page_num || 1,
          counterClause: rule.counterClause
        });
      }
    }

    const safetyScore = Math.max(0, score);
    let overallRisk = 'SAFE';
    if (risks.some((r) => r.severity === 'DANGER') || safetyScore < 60) {
      overallRisk = 'DANGER';
    } else if (risks.length > 0 || safetyScore < 90) {
      overallRisk = 'CAUTION';
    }

    return {
      profile,
      safetyScore,
      overallRisk,
      risks,
      blockedHallucinations
    };
  }
}
