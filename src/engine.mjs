import {
  STATUTORY_2026,
  getEblRulesForYear,
  round2,
} from './constants.mjs';

function toNum(value, fallback = 0) {
  if (value === undefined || value === null || value === '') return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) {
    throw new RangeError(`Expected a finite number, received "${value}".`);
  }
  return n;
}

function normalizePartnerType(raw) {
  const s = String(raw ?? 'LP').trim().toLowerCase();
  if (s === 'gp' || s.includes('general') || s.includes('manag')) return 'GP';
  if (s === 'profitsinterest' || s.includes('profit') || s.includes('carry') || s.includes('service')) {
    return 'ProfitsInterest';
  }
  return 'LP';
}

function normalizeParticipation(raw, partnerType) {
  if (raw === undefined || raw === null || raw === '') {
    return partnerType === 'LP' ? 'passive' : 'active';
  }
  const s = String(raw).trim().toLowerCase();
  return s.startsWith('act') ? 'active' : 'passive';
}

function normalizeFilingStatus(raw) {
  const s = String(raw ?? 'mfj').trim().toLowerCase();
  if (s.includes('sing') || s === 's' || s === 'hoh' || s === 'mfs') return 'single';
  return 'mfj';
}

export function normalizePartnershipMeta(rawMeta = {}, options = {}) {
  const year = options.year !== undefined && options.year !== null
    ? Number(options.year)
    : rawMeta.taxYear !== undefined
      ? Number(rawMeta.taxYear)
      : STATUTORY_2026.TAX_YEAR;

  getEblRulesForYear(year);

  return {
    entityName: String(rawMeta.entityName || 'Untitled Partnership LLC'),
    taxYear: year,
    entityType: String(rawMeta.entityType || 'Real Estate & Operating LLC'),
    stateCode: String(rawMeta.stateCode || 'US'),
    filingDueDate: String(
      rawMeta.filingDueDate || (year === 2025 ? 'March 16, 2026' : STATUTORY_2026.FORM_1065_DUE_DATE),
    ),
    extensionDueDate: String(
      rawMeta.extensionDueDate || (year === 2025 ? 'September 15, 2026' : STATUTORY_2026.FORM_7004_EXTENSION_DATE),
    ),
    entityTotalW2Wages: toNum(rawMeta.entityTotalW2Wages, 0),
    entityTotalUbia: toNum(rawMeta.entityTotalUbia, 0),
    includeRentalInQbi: rawMeta.includeRentalInQbi !== undefined ? Boolean(rawMeta.includeRentalInQbi) : true,
    isSstb: Boolean(rawMeta.isSstb ?? false),
    ptetPaidEntityLevel: toNum(rawMeta.ptetPaidEntityLevel, 0),
  };
}

export function normalizePartnerInput(raw, index = 0) {
  if (!raw || typeof raw !== 'object') {
    throw new TypeError(`Partner entry at index ${index} must be an object.`);
  }

  const partnerType = normalizePartnerType(raw.partnerType);
  const participation = normalizeParticipation(raw.participation, partnerType);
  const filingStatus = normalizeFilingStatus(raw.filingStatus);

  const beginningTaxCapital = toNum(raw.beginningTaxCapital, 0);
  const begRecourseDebt = toNum(raw.begRecourseDebt, toNum(raw.endRecourseDebt, 0));
  const endRecourseDebt = toNum(raw.endRecourseDebt, begRecourseDebt);
  const begQnrDebt = toNum(raw.begQnrDebt, toNum(raw.endQnrDebt, 0));
  const endQnrDebt = toNum(raw.endQnrDebt, begQnrDebt);
  const begNonrecourseDebt = toNum(raw.begNonrecourseDebt, toNum(raw.endNonrecourseDebt, 0));
  const endNonrecourseDebt = toNum(raw.endNonrecourseDebt, begNonrecourseDebt);

  const defaultBegOutsideBasis = Math.max(
    0,
    beginningTaxCapital + begRecourseDebt + begQnrDebt + begNonrecourseDebt,
  );
  const beginningOutsideBasis =
    raw.beginningOutsideBasis !== undefined && raw.beginningOutsideBasis !== null
      ? toNum(raw.beginningOutsideBasis, defaultBegOutsideBasis)
      : defaultBegOutsideBasis;

  const profitPct = toNum(raw.profitPct, 0);
  const lossPct = raw.lossPct !== undefined ? toNum(raw.lossPct, profitPct) : profitPct;
  const capitalPct = raw.capitalPct !== undefined ? toNum(raw.capitalPct, profitPct) : profitPct;

  return {
    id: String(raw.id || `partner-${index + 1}`),
    code: String(raw.code || `P-${String(index + 1).padStart(2, '0')}`),
    name: String(raw.name || `Partner ${index + 1}`),
    partnerType,
    participation,
    filingStatus,
    profitPct,
    lossPct,
    capitalPct,
    beginningTaxCapital,
    capitalContributed: toNum(raw.capitalContributed, 0),
    otherIncreaseDecrease: toNum(raw.otherIncreaseDecrease, 0),
    beginningOutsideBasis,
    begRecourseDebt,
    endRecourseDebt,
    begQnrDebt,
    endQnrDebt,
    begNonrecourseDebt,
    endNonrecourseDebt,
    box1Ordinary: toNum(raw.box1Ordinary, 0),
    box2Rental: toNum(raw.box2Rental, 0),
    box4aGuaranteedServices: toNum(raw.box4aGuaranteedServices, 0),
    box4bGuaranteedCapital: toNum(raw.box4bGuaranteedCapital, 0),
    box5Interest: toNum(raw.box5Interest, 0),
    box6aDividends: toNum(raw.box6aDividends, 0),
    box9aLtcg: toNum(raw.box9aLtcg, 0),
    box12Sec179: toNum(raw.box12Sec179, 0),
    box18aTaxExempt: toNum(raw.box18aTaxExempt, 0),
    box18cNondeductible: toNum(raw.box18cNondeductible, 0),
    box19aCashDist: toNum(raw.box19aCashDist, 0),
    box19cPropertyDist: toNum(raw.box19cPropertyDist, 0),
    prior704dCarryover: toNum(raw.prior704dCarryover, 0),
    prior465Carryover: toNum(raw.prior465Carryover, 0),
    prior469Carryover: toNum(raw.prior469Carryover, 0),
    prior461lNolCarryover: toNum(raw.prior461lNolCarryover, 0),
    otherPassiveIncome: toNum(raw.otherPassiveIncome, 0),
    otherBusinessIncome: toNum(raw.otherBusinessIncome, 0),
    notes: raw.notes ? String(raw.notes) : '',
  };
}

export function parsePartnershipJson(rawInput, options = {}) {
  let data;
  if (typeof rawInput === 'string') {
    try {
      data = JSON.parse(rawInput);
    } catch (err) {
      throw new SyntaxError(`Invalid partnership JSON: ${err.message}`);
    }
  } else if (rawInput && typeof rawInput === 'object') {
    data = rawInput;
  } else {
    throw new TypeError('Partnership input must be a JSON string or object.');
  }

  if (!Array.isArray(data.partners) || data.partners.length === 0) {
    throw new Error('Partnership JSON must include a non-empty "partners" array.');
  }

  const meta = normalizePartnershipMeta(data.meta || {}, options);
  const partners = data.partners.map((p, i) => normalizePartnerInput(p, i));
  return { meta, partners };
}

/**
 * Compute Schedule K-1 Item L Tax Basis Capital Account, Item K Debt Share,
 * § 705 Outside Tax Basis (with § 731(a) excess distribution gain),
 * strict 4-tier partner loss limitations (§ 704(d) -> § 465 -> § 469 -> § 461(l)),
 * and Schedule K-1 supplemental boxes (4c, 14A, Box 20 Code Z & Code AJ).
 */
export function computePartner(rawInput, rawMeta = {}, options = {}) {
  const input = normalizePartnerInput(rawInput);
  const meta = normalizePartnershipMeta(rawMeta, options);
  const taxYear = options.year !== undefined && options.year !== null
    ? Number(options.year)
    : meta.taxYear;
  const eblRules = getEblRulesForYear(taxYear);

  // 1. Schedule K-1 Item L (Tax Basis Capital Account Method)
  // Current Year Net Income / (Loss) excludes Guaranteed Payments (already deducted at entity level)
  const currentYearNetIncomeLoss = round2(
    input.box1Ordinary +
      input.box2Rental +
      input.box5Interest +
      input.box6aDividends +
      input.box9aLtcg -
      input.box12Sec179 +
      input.box18aTaxExempt -
      input.box18cNondeductible,
  );

  const withdrawalsDistributions = round2(
    Math.max(0, input.box19aCashDist) + Math.max(0, input.box19cPropertyDist),
  );

  const endingTaxCapital = round2(
    input.beginningTaxCapital +
      input.capitalContributed +
      currentYearNetIncomeLoss +
      input.otherIncreaseDecrease -
      withdrawalsDistributions,
  );

  const hasNegativeTaxCapital = endingTaxCapital < -0.005;

  // 2. Item K Partner's Share of Liabilities (§ 752)
  const begTotalDebt = round2(
    Math.max(0, input.begRecourseDebt) +
      Math.max(0, input.begQnrDebt) +
      Math.max(0, input.begNonrecourseDebt),
  );
  const endTotalDebt = round2(
    Math.max(0, input.endRecourseDebt) +
      Math.max(0, input.endQnrDebt) +
      Math.max(0, input.endNonrecourseDebt),
  );
  const netDebtChange = round2(endTotalDebt - begTotalDebt);
  const deemedDebtContribution = netDebtChange > 0 ? netDebtChange : 0;
  const deemedDebtDistribution = netDebtChange < 0 ? Math.abs(netDebtChange) : 0;

  // 3. Outside Tax Basis (§ 705) in mandatory IRS ordering:
  // Increases -> Cash & Deemed Distributions (§ 731(a) check) -> Property Distributions -> Nondeductible -> Losses
  const positiveIncomeItems = round2(
    Math.max(0, input.box1Ordinary) +
      Math.max(0, input.box2Rental) +
      Math.max(0, input.box5Interest) +
      Math.max(0, input.box6aDividends) +
      Math.max(0, input.box9aLtcg) +
      Math.max(0, input.box18aTaxExempt) +
      Math.max(0, input.otherIncreaseDecrease),
  );

  const tentativeBasisBeforeDist = round2(
    Math.max(0, input.beginningOutsideBasis) +
      Math.max(0, input.capitalContributed) +
      positiveIncomeItems +
      deemedDebtContribution,
  );

  const totalCashAndDeemedDist = round2(
    Math.max(0, input.box19aCashDist) + deemedDebtDistribution,
  );

  const sec731aCapitalGain =
    totalCashAndDeemedDist > tentativeBasisBeforeDist
      ? round2(totalCashAndDeemedDist - tentativeBasisBeforeDist)
      : 0;

  const basisAfterCashDist = round2(
    Math.max(0, tentativeBasisBeforeDist - totalCashAndDeemedDist),
  );

  const propertyDistBasisReduction = round2(
    Math.min(basisAfterCashDist, Math.max(0, input.box19cPropertyDist)),
  );

  const basisAfterAllDist = round2(
    Math.max(0, basisAfterCashDist - propertyDistBasisReduction),
  );

  const nondeductibleReduction = round2(
    Math.min(basisAfterAllDist, Math.max(0, input.box18cNondeductible)),
  );

  const basisAvailableForLosses = round2(
    Math.max(0, basisAfterAllDist - nondeductibleReduction),
  );

  // 4. Strict 4-Tier Partner Loss Limitation Engine
  // Gross current-year tax losses across distributive boxes
  const currentYearGrossLoss = round2(
    Math.abs(Math.min(0, input.box1Ordinary)) +
      Math.abs(Math.min(0, input.box2Rental)) +
      Math.abs(Math.min(0, input.box5Interest)) +
      Math.abs(Math.min(0, input.box6aDividends)) +
      Math.abs(Math.min(0, input.box9aLtcg)) +
      Math.max(0, input.box12Sec179) +
      Math.abs(Math.min(0, input.otherIncreaseDecrease)),
  );

  // TIER 1: § 704(d) Outside Tax Basis Limitation
  const totalLossToTestTier1 = round2(
    currentYearGrossLoss + Math.max(0, input.prior704dCarryover),
  );
  const tier1AllowedLoss = round2(
    Math.min(totalLossToTestTier1, basisAvailableForLosses),
  );
  const tier1Suspended704d = round2(
    Math.max(0, totalLossToTestTier1 - tier1AllowedLoss),
  );

  const endingOutsideBasis = round2(
    Math.max(0, basisAvailableForLosses - tier1AllowedLoss),
  );

  // TIER 2: § 465 At-Risk Limitation (Form 6198)
  // Excludes general Nonrecourse debt; INCLUDES Recourse + Qualified Nonrecourse Financing (Real Estate)
  const atRiskAmountAvailable = round2(
    Math.max(0, basisAvailableForLosses - Math.max(0, input.endNonrecourseDebt)),
  );
  const totalLossToTestTier2 = round2(
    tier1AllowedLoss + Math.max(0, input.prior465Carryover),
  );
  const tier2AllowedLoss = round2(
    Math.min(totalLossToTestTier2, atRiskAmountAvailable),
  );
  const tier2Suspended465 = round2(
    Math.max(0, totalLossToTestTier2 - tier2AllowedLoss),
  );

  // TIER 3: § 469 Passive Activity Loss (Form 8582)
  const totalLossToTestTier3 = round2(
    tier2AllowedLoss + Math.max(0, input.prior469Carryover),
  );
  let passiveIncomeOffset = 0;
  let tier3AllowedLoss = 0;
  let tier3Suspended469 = 0;

  if (input.participation === 'active') {
    tier3AllowedLoss = totalLossToTestTier3;
    tier3Suspended469 = 0;
  } else {
    // Passive LP: can only deduct passive loss up to passive income (other passive income + positive passive K-1 income)
    passiveIncomeOffset = round2(
      Math.max(0, input.otherPassiveIncome) +
        Math.max(0, input.box2Rental) +
        Math.max(0, input.box1Ordinary),
    );
    tier3AllowedLoss = round2(Math.min(totalLossToTestTier3, passiveIncomeOffset));
    tier3Suspended469 = round2(Math.max(0, totalLossToTestTier3 - tier3AllowedLoss));
  }

  // TIER 4: § 461(l) Excess Business Loss (Form 461)
  // 2026: Rev. Proc. 2025-32 § 4.31 & P.L. 119-21 § 70601 ($256K Single / $512K MFJ, prior EBL re-tested)
  // 2025: Rev. Proc. 2024-40 ($313K Single / $626K MFJ)
  const eblThreshold2026 =
    input.filingStatus === 'mfj'
      ? STATUTORY_2026.EBL_MFJ_2026
      : STATUTORY_2026.EBL_SINGLE_2026;
  const eblPrior2025Ref =
    input.filingStatus === 'mfj'
      ? STATUTORY_2026.EBL_MFJ_2025
      : STATUTORY_2026.EBL_SINGLE_2025;
  const eblThresholdApplied =
    input.filingStatus === 'mfj' ? eblRules.mfjCap : eblRules.singleCap;

  const priorEblIncluded = eblRules.retestPriorEblCarryforward
    ? Math.max(0, input.prior461lNolCarryover)
    : 0;

  const netBusinessLossTested461l = round2(
    Math.max(
      0,
      tier3AllowedLoss +
        priorEblIncluded -
        Math.max(0, input.otherBusinessIncome),
    ),
  );

  const tier4Disallowed461lEbl = round2(
    Math.max(0, netBusinessLossTested461l - eblThresholdApplied),
  );

  const nolCarryforwardForm172 = tier4Disallowed461lEbl;

  const netCurrentlyDeductibleLoss = round2(
    Math.max(0, tier3AllowedLoss - Math.min(tier3AllowedLoss, tier4Disallowed461lEbl)),
  );

  const form461SingleLineAlert =
    tier3AllowedLoss > eblRules.form461SingleLineTrigger ||
    currentYearGrossLoss > eblRules.form461SingleLineTrigger;

  const requiresBox20CodeAJ = form461SingleLineAlert || tier4Disallowed461lEbl > 0;

  let bindingTier = 'None';
  if (tier4Disallowed461lEbl > 0) {
    bindingTier = `Tier 4: § 461(l) ${taxYear} EBL`;
  } else if (tier3Suspended469 > 0) {
    bindingTier = 'Tier 3: § 469 Passive';
  } else if (tier2Suspended465 > 0) {
    bindingTier = 'Tier 2: § 465 At-Risk';
  } else if (tier1Suspended704d > 0) {
    bindingTier = 'Tier 1: § 704(d) Basis';
  }

  // 5. Schedule K-1 Supplemental Boxes: 4c, 14A, Box 20 Code Z (QBI)
  const box4cGuaranteedTotal = round2(
    Math.max(0, input.box4aGuaranteedServices) + Math.max(0, input.box4bGuaranteedCapital),
  );

  // IRC § 1402(a)(13): GPs include Box 1 + Box 4a; Limited Partners / Profits Interest include Box 4a services only
  const box14aSelfEmployment =
    input.partnerType === 'GP'
      ? round2(input.box1Ordinary + Math.max(0, input.box4aGuaranteedServices))
      : round2(Math.max(0, input.box4aGuaranteedServices));

  // Box 20 Code Z (§ 199A QBI): excludes Guaranteed Payments (§ 199A(c)(4)), Interest, Dividends, Cap Gains
  const box20CodeZQbi = round2(
    input.box1Ordinary +
      (meta.includeRentalInQbi ? input.box2Rental : 0) -
      Math.max(0, input.box12Sec179),
  );

  const box20CodeZW2Wages = round2(meta.entityTotalW2Wages * (input.profitPct / 100));
  const box20CodeZUbia = round2(meta.entityTotalUbia * (input.capitalPct / 100));
  const estimatedQbiDeduction20Pct =
    box20CodeZQbi > 0 ? round2(box20CodeZQbi * 0.2) : 0;

  const ptetShare = round2(meta.ptetPaidEntityLevel * (input.profitPct / 100));

  return {
    input,
    taxYear,
    currentYearNetIncomeLoss,
    withdrawalsDistributions,
    endingTaxCapital,
    hasNegativeTaxCapital,
    begTotalDebt,
    endTotalDebt,
    netDebtChange,
    deemedDebtContribution,
    deemedDebtDistribution,
    positiveIncomeItems,
    tentativeBasisBeforeDist,
    totalCashAndDeemedDist,
    sec731aCapitalGain,
    basisAfterCashDist,
    propertyDistBasisReduction,
    basisAfterAllDist,
    nondeductibleReduction,
    basisAvailableForLosses,
    endingOutsideBasis,
    currentYearGrossLoss,
    totalLossToTestTier1,
    tier1AllowedLoss,
    tier1Suspended704d,
    atRiskAmountAvailable,
    totalLossToTestTier2,
    tier2AllowedLoss,
    tier2Suspended465,
    passiveIncomeOffset,
    totalLossToTestTier3,
    tier3AllowedLoss,
    tier3Suspended469,
    eblThreshold2026,
    eblPrior2025Ref,
    eblThresholdApplied,
    form461SingleLineTriggerApplied: eblRules.form461SingleLineTrigger,
    nolTaxableIncomeCapPct: eblRules.nolTaxableIncomeCapPct,
    retestPriorEblCarryforward: eblRules.retestPriorEblCarryforward,
    netBusinessLossTested461l,
    tier4Disallowed461lEbl,
    nolCarryforwardForm172,
    netCurrentlyDeductibleLoss,
    form461SingleLineAlert,
    requiresBox20CodeAJ,
    bindingTier,
    box4cGuaranteedTotal,
    box14aSelfEmployment,
    box20CodeZQbi,
    box20CodeZW2Wages,
    box20CodeZUbia,
    estimatedQbiDeduction20Pct,
    ptetShare,
  };
}

export function computePartnershipRollup(partners, rawMeta = {}, options = {}) {
  const meta = normalizePartnershipMeta(rawMeta, options);
  const taxYear = options.year !== undefined && options.year !== null
    ? Number(options.year)
    : meta.taxYear;
  const eblRules = getEblRulesForYear(taxYear);

  const rows = partners.map((p, idx) =>
    computePartner(normalizePartnerInput(p, idx), meta, { year: taxYear }),
  );

  const sum = (fn) => round2(rows.reduce((acc, r) => acc + fn(r), 0));

  const profitPctSum = sum((r) => r.input.profitPct);
  const lossPctSum = sum((r) => r.input.lossPct);
  const capitalPctSum = sum((r) => r.input.capitalPct);
  const pctTieOutOk =
    rows.length > 0 &&
    Math.abs(profitPctSum - 100) < 0.02 &&
    Math.abs(lossPctSum - 100) < 0.02 &&
    Math.abs(capitalPctSum - 100) < 0.02;

  const sumBeginningTaxCapital = sum((r) => r.input.beginningTaxCapital);
  const sumCapitalContributed = sum((r) => r.input.capitalContributed);
  const sumCurrentYearNetIncomeLoss = sum((r) => r.currentYearNetIncomeLoss);
  const sumOtherIncreaseDecrease = sum((r) => r.input.otherIncreaseDecrease);
  const sumWithdrawalsDistributions = sum((r) => r.withdrawalsDistributions);
  const sumEndingTaxCapital = sum((r) => r.endingTaxCapital);

  const expectedEndingTaxCapital = round2(
    sumBeginningTaxCapital +
      sumCapitalContributed +
      sumCurrentYearNetIncomeLoss +
      sumOtherIncreaseDecrease -
      sumWithdrawalsDistributions,
  );
  const itemLVariance = round2(sumEndingTaxCapital - expectedEndingTaxCapital);
  const itemLTieOutOk = Math.abs(itemLVariance) < 0.005;

  const recon = {
    taxYear,
    eblRules,
    partnerCount: rows.length,
    profitPctSum,
    lossPctSum,
    capitalPctSum,
    pctTieOutOk,

    sumBeginningTaxCapital,
    sumCapitalContributed,
    sumCurrentYearNetIncomeLoss,
    sumOtherIncreaseDecrease,
    sumWithdrawalsDistributions,
    sumEndingTaxCapital,
    expectedEndingTaxCapital,
    itemLVariance,
    itemLTieOutOk,

    sumBegDebt: sum((r) => r.begTotalDebt),
    sumEndDebt: sum((r) => r.endTotalDebt),
    sumEndRecourse: sum((r) => r.input.endRecourseDebt),
    sumEndQnr: sum((r) => r.input.endQnrDebt),
    sumEndNonrecourse: sum((r) => r.input.endNonrecourseDebt),
    sumEndingOutsideBasis: sum((r) => r.endingOutsideBasis),

    sumBox1Ordinary: sum((r) => r.input.box1Ordinary),
    sumBox2Rental: sum((r) => r.input.box2Rental),
    sumBox4aServices: sum((r) => r.input.box4aGuaranteedServices),
    sumBox4bCapital: sum((r) => r.input.box4bGuaranteedCapital),
    sumBox4cGuaranteed: sum((r) => r.box4cGuaranteedTotal),
    sumBox5Interest: sum((r) => r.input.box5Interest),
    sumBox6aDividends: sum((r) => r.input.box6aDividends),
    sumBox9aLtcg: sum((r) => r.input.box9aLtcg),
    sumBox12Sec179: sum((r) => r.input.box12Sec179),
    sumBox14aSe: sum((r) => r.box14aSelfEmployment),
    sumBox18aTaxExempt: sum((r) => r.input.box18aTaxExempt),
    sumBox18cNondeductible: sum((r) => r.input.box18cNondeductible),
    sumBox19aCashDist: sum((r) => r.input.box19aCashDist),
    sumBox19cPropDist: sum((r) => r.input.box19cPropertyDist),
    sumBox20ZQbi: sum((r) => r.box20CodeZQbi),
    sumBox20ZW2: sum((r) => r.box20CodeZW2Wages),
    sumBox20ZUbia: sum((r) => r.box20CodeZUbia),
    sumEstimatedQbiDeduction: sum((r) => r.estimatedQbiDeduction20Pct),

    sumSec731aGain: sum((r) => r.sec731aCapitalGain),
    sumTier1Suspended704d: sum((r) => r.tier1Suspended704d),
    sumTier2Suspended465: sum((r) => r.tier2Suspended465),
    sumTier3Suspended469: sum((r) => r.tier3Suspended469),
    sumTier4Disallowed461l: sum((r) => r.tier4Disallowed461lEbl),
    sumNolCarryforwardForm172: sum((r) => r.nolCarryforwardForm172),
    sumNetDeductibleLoss: sum((r) => r.netCurrentlyDeductibleLoss),

    negativeCapitalCount: rows.filter((r) => r.hasNegativeTaxCapital).length,
    sec731aAlertCount: rows.filter((r) => r.sec731aCapitalGain > 0).length,
    eblTriggeredCount: rows.filter((r) => r.tier4Disallowed461lEbl > 0).length,
    form461AlertCount: rows.filter((r) => r.form461SingleLineAlert).length,
    box20CodeAJCount: rows.filter((r) => r.requiresBox20CodeAJ).length,
    latePenaltyPerMonth: rows.length * eblRules.latePenaltyPerPartnerMonth,
    latePenaltyPerMonth2026:
      rows.length * STATUTORY_2026.FORM_1065_LATE_PENALTY_PER_PARTNER_MONTH_2026,
  };

  return { meta, rows, recon };
}

export function evaluatePartnership(rawInput, options = {}) {
  const { meta, partners } = parsePartnershipJson(rawInput, options);
  return computePartnershipRollup(partners, meta, options);
}
