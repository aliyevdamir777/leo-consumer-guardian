export const DEMO_FIXTURES = {
  APARTMENT_LEASE: {
    security_deposit_non_refundable: {
      value: true,
      evidence_quote: 'Security Deposit of $2,400 paid by [PERSON_1] shall be strictly non-refundable under any circumstances.',
      page_num: 1
    },
    eviction_notice_days: {
      value: 3,
      evidence_quote: 'Landlord reserves the right to terminate this Lease and initiate eviction upon 3 days written notice.',
      page_num: 1
    },
    auto_renewal_trap: {
      value: true,
      evidence_quote: 'This Lease shall automatically renew for an additional 12-month term unless Tenant notifies Landlord 60 days prior.',
      page_num: 2
    },
    late_fee_percent: {
      value: 12,
      evidence_quote: 'Any rent unpaid after the 2nd day of the month shall incur a late fee equal to 12% of the monthly rent.',
      page_num: 1
    }
  },
  SAAS_SUBSCRIPTION: {
    auto_renewal_without_notice: {
      value: true,
      evidence_quote: 'Upon expiration of the 7-day trial, [PERSON_1] will be automatically billed $299/year without prior reminder.',
      page_num: 1
    },
    no_refund_policy: {
      value: true,
      evidence_quote: 'All subscription fees are final and strictly non-refundable upon cancellation.',
      page_num: 1
    },
    unilateral_price_change: {
      value: true,
      evidence_quote: 'Provider may modify subscription pricing at any time at its sole discretion without advance notice.',
      page_num: 2
    },
    data_resale_or_ai_training: {
      value: true,
      evidence_quote: 'Customer grants Provider a perpetual license to sell Customer Data and use all uploaded content to train AI models.',
      page_num: 2
    },
    mandatory_arbitration: {
      value: true,
      evidence_quote: 'All disputes shall be resolved exclusively by binding individual arbitration; Customer waives class action rights.',
      page_num: 2
    }
  },
  EMPLOYMENT_OFFER: {
    non_compete_months: {
      value: 24,
      evidence_quote: 'Employee [PERSON_1] agrees not to work for any technology company worldwide for 24 months following termination.',
      page_num: 1
    },
    ip_overreach: {
      value: true,
      evidence_quote: 'All inventions, code, and creative works conceived by Employee at any time, including off-duty hours on personal equipment, belong solely to Employer.',
      page_num: 1
    },
    at_will_with_penalties: {
      value: true,
      evidence_quote: 'Should Employee resign within the first 18 months, Employee shall pay Employer a $10,000 training liquidated penalty.',
      page_num: 2
    },
    mandatory_arbitration: {
      value: true,
      evidence_quote: 'Employee waives the right to a jury trial and agrees to mandatory private arbitration.',
      page_num: 2
    }
  }
};
