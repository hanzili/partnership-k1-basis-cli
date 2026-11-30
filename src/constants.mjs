/**
 * Verified 2026 & 2025 IRS Form 1065 / Schedule K-1 Statutory Constants
 * Sources:
 * - P.L. 119-21 § 70601 (permanent § 461(l) Excess Business Loss + prior EBL carryforward re-testing)
 * - Rev. Proc. 2025-32 § 4.31 (2026 § 461(l) inflation adjustments: $256,000 Single / $512,000 MFJ)
 * - Rev. Proc. 2024-40 (2025 § 461(l) reference thresholds: $313,000 Single / $626,000 MFJ)
 * - IRC § 172(a)(2) (80% taxable income NOL carryforward cap)
 * - IRC § 6698 & Rev. Proc. 2025-32 ($255/partner/month Form 1065 late-filing penalty for 2026)
 */

export const STATUTORY_2026 = Object.freeze({
  TAX_YEAR: 2026,
  EBL_SINGLE_2026: 256000,
  EBL_MFJ_2026: 512000,
  EBL_SINGLE_2025: 313000,
  EBL_MFJ_2025: 626000,
  FORM_461_SINGLE_LINE_TRIGGER: 128000,
  FORM_461_SINGLE_LINE_TRIGGER_2025: 156500,
  NOL_TAXABLE_INCOME_CAP_PCT: 80,
  QBI_THRESHOLD_SINGLE_2026: 201750,
  QBI_THRESHOLD_MFJ_2026: 403500,
  QBI_MIN_DEDUCTION_FLOOR_2026: 400,
  SEC_179_MAX_2026: 2560000,
  SEC_179_PHASEOUT_2026: 4090000,
  FORM_1065_LATE_PENALTY_PER_PARTNER_MONTH_2026: 255,
  FORM_1065_LATE_PENALTY_PER_PARTNER_MONTH_2025: 245,
  FORM_1065_DUE_DATE: 'March 15, 2027',
  FORM_7004_EXTENSION_DATE: 'September 15, 2027',
});

export const EBL_RULES_BY_YEAR = Object.freeze({
  2026: Object.freeze({
    taxYear: 2026,
    singleCap: STATUTORY_2026.EBL_SINGLE_2026,
    mfjCap: STATUTORY_2026.EBL_MFJ_2026,
    form461SingleLineTrigger: STATUTORY_2026.FORM_461_SINGLE_LINE_TRIGGER,
    nolTaxableIncomeCapPct: STATUTORY_2026.NOL_TAXABLE_INCOME_CAP_PCT,
    retestPriorEblCarryforward: true,
    latePenaltyPerPartnerMonth: STATUTORY_2026.FORM_1065_LATE_PENALTY_PER_PARTNER_MONTH_2026,
    authority: 'Rev. Proc. 2025-32 § 4.31 & P.L. 119-21 § 70601',
  }),
  2025: Object.freeze({
    taxYear: 2025,
    singleCap: STATUTORY_2026.EBL_SINGLE_2025,
    mfjCap: STATUTORY_2026.EBL_MFJ_2025,
    form461SingleLineTrigger: STATUTORY_2026.FORM_461_SINGLE_LINE_TRIGGER_2025,
    nolTaxableIncomeCapPct: STATUTORY_2026.NOL_TAXABLE_INCOME_CAP_PCT,
    retestPriorEblCarryforward: false,
    latePenaltyPerPartnerMonth: STATUTORY_2026.FORM_1065_LATE_PENALTY_PER_PARTNER_MONTH_2025,
    authority: 'Rev. Proc. 2024-40 (Pre-P.L. 119-21 2025 Reference)',
  }),
});

export function getEblRulesForYear(year = 2026) {
  const yr = Number(year);
  if (yr !== 2026 && yr !== 2025) {
    throw new RangeError(`Unsupported tax year "${year}". Supported years: 2026, 2025.`);
  }
  return EBL_RULES_BY_YEAR[yr];
}

export function round2(n) {
  if (!Number.isFinite(n)) return 0;
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function fmtCurrency(n, showSign = false) {
  const val = round2(n);
  const absStr = Math.abs(val).toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
  if (val < 0) return `(${absStr})`;
  if (showSign && val > 0) return `+${absStr}`;
  return absStr;
}

export function fmtCurrencyExact(n) {
  const val = round2(n);
  const absStr = Math.abs(val).toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return val < 0 ? `(${absStr})` : absStr;
}

export function fmtPct(n) {
  return `${round2(n).toFixed(2)}%`;
}

export function csvEscape(v) {
  const s = String(v ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n') || s.includes('\r')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}
