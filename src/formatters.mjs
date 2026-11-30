import {
  csvEscape,
  fmtCurrency,
  fmtCurrencyExact,
  fmtPct,
} from './constants.mjs';

function toCsv(rows) {
  return `${rows.map((r) => r.map(csvEscape).join(',')).join('\n')}\n`;
}

// ============================================================================
// 1. BASIS COMMAND (Item L Tax Basis Capital + § 705 Outside Tax Basis)
// ============================================================================

export function buildBasisJson({ meta, rows, recon }) {
  return {
    meta,
    tieOut: {
      partnerCount: recon.partnerCount,
      profitPctSum: recon.profitPctSum,
      lossPctSum: recon.lossPctSum,
      capitalPctSum: recon.capitalPctSum,
      pctTieOutOk: recon.pctTieOutOk,
      sumBeginningTaxCapital: recon.sumBeginningTaxCapital,
      sumCapitalContributed: recon.sumCapitalContributed,
      sumCurrentYearNetIncomeLoss: recon.sumCurrentYearNetIncomeLoss,
      sumOtherIncreaseDecrease: recon.sumOtherIncreaseDecrease,
      sumWithdrawalsDistributions: recon.sumWithdrawalsDistributions,
      sumEndingTaxCapital: recon.sumEndingTaxCapital,
      expectedEndingTaxCapital: recon.expectedEndingTaxCapital,
      itemLVariance: recon.itemLVariance,
      itemLTieOutOk: recon.itemLTieOutOk,
    },
    totals: {
      sumBegDebt: recon.sumBegDebt,
      sumEndDebt: recon.sumEndDebt,
      sumEndRecourse: recon.sumEndRecourse,
      sumEndQnr: recon.sumEndQnr,
      sumEndNonrecourse: recon.sumEndNonrecourse,
      sumEndingOutsideBasis: recon.sumEndingOutsideBasis,
      sumSec731aGain: recon.sumSec731aGain,
      negativeCapitalCount: recon.negativeCapitalCount,
      sec731aAlertCount: recon.sec731aAlertCount,
    },
    partners: rows.map((r) => ({
      code: r.input.code,
      name: r.input.name,
      partnerType: r.input.partnerType,
      participation: r.input.participation,
      filingStatus: r.input.filingStatus,
      itemJ: {
        profitPct: r.input.profitPct,
        lossPct: r.input.lossPct,
        capitalPct: r.input.capitalPct,
      },
      itemL: {
        beginningTaxCapital: r.input.beginningTaxCapital,
        capitalContributed: r.input.capitalContributed,
        currentYearNetIncomeLoss: r.currentYearNetIncomeLoss,
        otherIncreaseDecrease: r.input.otherIncreaseDecrease,
        withdrawalsDistributions: r.withdrawalsDistributions,
        endingTaxCapital: r.endingTaxCapital,
        hasNegativeTaxCapital: r.hasNegativeTaxCapital,
      },
      itemKDebt: {
        begRecourseDebt: r.input.begRecourseDebt,
        endRecourseDebt: r.input.endRecourseDebt,
        begQnrDebt: r.input.begQnrDebt,
        endQnrDebt: r.input.endQnrDebt,
        begNonrecourseDebt: r.input.begNonrecourseDebt,
        endNonrecourseDebt: r.input.endNonrecourseDebt,
        begTotalDebt: r.begTotalDebt,
        endTotalDebt: r.endTotalDebt,
        netDebtChange: r.netDebtChange,
        deemedDebtContribution: r.deemedDebtContribution,
        deemedDebtDistribution: r.deemedDebtDistribution,
      },
      outsideBasis705: {
        beginningOutsideBasis: r.input.beginningOutsideBasis,
        positiveIncomeItems: r.positiveIncomeItems,
        deemedDebtContribution: r.deemedDebtContribution,
        tentativeBasisBeforeDist: r.tentativeBasisBeforeDist,
        totalCashAndDeemedDist: r.totalCashAndDeemedDist,
        sec731aCapitalGain: r.sec731aCapitalGain,
        basisAfterCashDist: r.basisAfterCashDist,
        propertyDistBasisReduction: r.propertyDistBasisReduction,
        basisAfterAllDist: r.basisAfterAllDist,
        nondeductibleReduction: r.nondeductibleReduction,
        basisAvailableForLosses: r.basisAvailableForLosses,
        tier1AllowedLoss: r.tier1AllowedLoss,
        endingOutsideBasis: r.endingOutsideBasis,
      },
    })),
  };
}

export function formatBasisMarkdown({ meta, rows, recon }) {
  const lines = [
    `# IRS Form 1065 Schedule K-1 — Item L Tax Basis Capital & § 705 Outside Basis (${meta.taxYear})`,
    '',
    `- **Partnership:** ${meta.entityName} (${meta.entityType} · ${meta.stateCode})`,
    `- **Partners:** ${recon.partnerCount} | **Ownership Tie-Out (P/L/C %):** ${fmtPct(recon.profitPctSum)} / ${fmtPct(recon.lossPctSum)} / ${fmtPct(recon.capitalPctSum)} (${recon.pctTieOutOk ? 'PASS' : 'CHECK'})`,
    `- **Entity Item L Capital Tie-Out:** Ending ${fmtCurrencyExact(recon.sumEndingTaxCapital)} vs Expected ${fmtCurrencyExact(recon.expectedEndingTaxCapital)} | **Variance:** **${fmtCurrencyExact(recon.itemLVariance)}** (${recon.itemLTieOutOk ? 'PASS' : 'FAIL'})`,
    `- **Alerts:** Negative Item L Capital Accounts: **${recon.negativeCapitalCount}** | § 731(a) Excess-Distribution Capital Gain Triggers: **${recon.sec731aAlertCount}** (Total Gain: **${fmtCurrency(recon.sumSec731aGain)}**)`,
    '',
    '## 1. Schedule K-1 Item L — Tax Basis Capital Account Rollforward',
    '',
    '| Code | Partner | Role | Beg Tax Capital | Contributions | CY Net Inc / (Loss) | Other Adj | Distributions | End Tax Capital | Flag |',
    '| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |',
  ];

  for (const r of rows) {
    lines.push(
      `| ${r.input.code} | ${r.input.name} | ${r.input.partnerType} | ${fmtCurrency(r.input.beginningTaxCapital)} | ${fmtCurrency(r.input.capitalContributed)} | ${fmtCurrency(r.currentYearNetIncomeLoss)} | ${fmtCurrency(r.input.otherIncreaseDecrease)} | ${fmtCurrency(-r.withdrawalsDistributions)} | ${fmtCurrency(r.endingTaxCapital)} | ${r.hasNegativeTaxCapital ? 'NEGATIVE CAPITAL' : 'OK'} |`,
    );
  }

  lines.push(
    `| **TOTAL** | **Entity Tie-Out (Var: ${fmtCurrencyExact(recon.itemLVariance)})** | **${recon.partnerCount}** | **${fmtCurrency(recon.sumBeginningTaxCapital)}** | **${fmtCurrency(recon.sumCapitalContributed)}** | **${fmtCurrency(recon.sumCurrentYearNetIncomeLoss)}** | **${fmtCurrency(recon.sumOtherIncreaseDecrease)}** | **${fmtCurrency(-recon.sumWithdrawalsDistributions)}** | **${fmtCurrency(recon.sumEndingTaxCapital)}** | **${recon.itemLTieOutOk ? 'TIED $0.00' : 'VARIANCE'}** |`,
    '',
    '## 2. § 705 Outside Tax Basis & Item K Debt Share (Mandatory IRS Ordering)',
    '',
    '| Code | Partner | Beg Outside Basis | End Recourse | End QNR (§465) | End Nonrecourse | Net Debt Chg | Cash+Deemed Dist | § 731(a) Gain | Basis Avail Losses | End Outside Basis |',
    '| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
  );

  for (const r of rows) {
    lines.push(
      `| ${r.input.code} | ${r.input.name} | ${fmtCurrency(r.input.beginningOutsideBasis)} | ${fmtCurrency(r.input.endRecourseDebt)} | ${fmtCurrency(r.input.endQnrDebt)} | ${fmtCurrency(r.input.endNonrecourseDebt)} | ${fmtCurrency(r.netDebtChange, true)} | ${fmtCurrency(r.totalCashAndDeemedDist)} | ${r.sec731aCapitalGain > 0 ? `**${fmtCurrency(r.sec731aCapitalGain)}**` : '$0'} | ${fmtCurrency(r.basisAvailableForLosses)} | ${fmtCurrency(r.endingOutsideBasis)} |`,
    );
  }

  lines.push(
    `| **TOTAL** | **All Partners** | — | **${fmtCurrency(recon.sumEndRecourse)}** | **${fmtCurrency(recon.sumEndQnr)}** | **${fmtCurrency(recon.sumEndNonrecourse)}** | **${fmtCurrency(recon.sumEndDebt - recon.sumBegDebt, true)}** | — | **${fmtCurrency(recon.sumSec731aGain)}** | — | **${fmtCurrency(recon.sumEndingOutsideBasis)}** |`,
  );

  const sec731Rows = rows.filter((r) => r.sec731aCapitalGain > 0);
  if (sec731Rows.length > 0) {
    lines.push('', '### § 731(a) Excess-Distribution Capital Gain Alerts', '');
    for (const r of sec731Rows) {
      lines.push(
        `- **${r.input.code} (${r.input.name}):** Cash + Deemed § 752(b) Debt Distribution (${fmtCurrency(r.totalCashAndDeemedDist)}) exceeded Tentative Outside Basis (${fmtCurrency(r.tentativeBasisBeforeDist)}) → **${fmtCurrency(r.sec731aCapitalGain)} taxable capital gain** under IRC § 731(a).`,
      );
    }
  }

  lines.push(
    '',
    '> Preparation utility only — not tax or legal advice. Verify Item L tax basis method, § 752 liability allocations, and § 731(a) gain recognition with a qualified CPA.',
  );

  return lines.join('\n');
}

export function formatBasisCsv({ rows, recon }) {
  const header = [
    'code',
    'name',
    'partnerType',
    'beginningTaxCapital',
    'capitalContributed',
    'currentYearNetIncomeLoss',
    'otherIncreaseDecrease',
    'withdrawalsDistributions',
    'endingTaxCapital',
    'hasNegativeTaxCapital',
    'begTotalDebt',
    'endRecourseDebt',
    'endQnrDebt',
    'endNonrecourseDebt',
    'endTotalDebt',
    'netDebtChange',
    'beginningOutsideBasis',
    'tentativeBasisBeforeDist',
    'totalCashAndDeemedDist',
    'sec731aCapitalGain',
    'basisAvailableForLosses',
    'tier1AllowedLoss',
    'endingOutsideBasis',
  ];

  const dataRows = rows.map((r) => [
    r.input.code,
    r.input.name,
    r.input.partnerType,
    r.input.beginningTaxCapital,
    r.input.capitalContributed,
    r.currentYearNetIncomeLoss,
    r.input.otherIncreaseDecrease,
    r.withdrawalsDistributions,
    r.endingTaxCapital,
    r.hasNegativeTaxCapital ? 'YES' : 'NO',
    r.begTotalDebt,
    r.input.endRecourseDebt,
    r.input.endQnrDebt,
    r.input.endNonrecourseDebt,
    r.endTotalDebt,
    r.netDebtChange,
    r.input.beginningOutsideBasis,
    r.tentativeBasisBeforeDist,
    r.totalCashAndDeemedDist,
    r.sec731aCapitalGain,
    r.basisAvailableForLosses,
    r.tier1AllowedLoss,
    r.endingOutsideBasis,
  ]);

  const totalRow = [
    'TOTAL',
    `Entity Tie-Out Variance: ${recon.itemLVariance.toFixed(2)}`,
    `${recon.partnerCount} partners`,
    recon.sumBeginningTaxCapital,
    recon.sumCapitalContributed,
    recon.sumCurrentYearNetIncomeLoss,
    recon.sumOtherIncreaseDecrease,
    recon.sumWithdrawalsDistributions,
    recon.sumEndingTaxCapital,
    recon.negativeCapitalCount,
    recon.sumBegDebt,
    recon.sumEndRecourse,
    recon.sumEndQnr,
    recon.sumEndNonrecourse,
    recon.sumEndDebt,
    Number((recon.sumEndDebt - recon.sumBegDebt).toFixed(2)),
    '',
    '',
    '',
    recon.sumSec731aGain,
    '',
    '',
    recon.sumEndingOutsideBasis,
  ];

  return toCsv([header, ...dataRows, totalRow]);
}

// ============================================================================
// 2. LOSS-LIMITS COMMAND (Strict 4-Tier Partner Loss Limitation Waterfall)
// ============================================================================

export function buildLossLimitsJson({ meta, rows, recon }) {
  return {
    meta,
    statutory: recon.eblRules,
    totals: {
      partnerCount: recon.partnerCount,
      sumTier1Suspended704d: recon.sumTier1Suspended704d,
      sumTier2Suspended465: recon.sumTier2Suspended465,
      sumTier3Suspended469: recon.sumTier3Suspended469,
      sumTier4Disallowed461l: recon.sumTier4Disallowed461l,
      sumNolCarryforwardForm172: recon.sumNolCarryforwardForm172,
      sumNetDeductibleLoss: recon.sumNetDeductibleLoss,
      eblTriggeredCount: recon.eblTriggeredCount,
      form461AlertCount: recon.form461AlertCount,
      box20CodeAJCount: recon.box20CodeAJCount,
    },
    partners: rows.map((r) => ({
      code: r.input.code,
      name: r.input.name,
      partnerType: r.input.partnerType,
      participation: r.input.participation,
      filingStatus: r.input.filingStatus,
      currentYearGrossLoss: r.currentYearGrossLoss,
      tier1Basis704d: {
        basisAvailableForLosses: r.basisAvailableForLosses,
        prior704dCarryover: r.input.prior704dCarryover,
        totalLossTested: r.totalLossToTestTier1,
        allowedLoss: r.tier1AllowedLoss,
        suspendedCarryforward: r.tier1Suspended704d,
      },
      tier2AtRisk465: {
        atRiskAmountAvailable: r.atRiskAmountAvailable,
        excludedNonrecourseDebt: r.input.endNonrecourseDebt,
        prior465Carryover: r.input.prior465Carryover,
        totalLossTested: r.totalLossToTestTier2,
        allowedLoss: r.tier2AllowedLoss,
        suspendedCarryforward: r.tier2Suspended465,
      },
      tier3Passive469: {
        participation: r.input.participation,
        passiveIncomeOffset: r.passiveIncomeOffset,
        prior469Carryover: r.input.prior469Carryover,
        totalLossTested: r.totalLossToTestTier3,
        allowedLoss: r.tier3AllowedLoss,
        suspendedCarryforward: r.tier3Suspended469,
      },
      tier4ExcessBusinessLoss461l: {
        taxYear: r.taxYear,
        filingStatus: r.input.filingStatus,
        eblThresholdApplied: r.eblThresholdApplied,
        eblThreshold2026: r.eblThreshold2026,
        eblPrior2025Ref: r.eblPrior2025Ref,
        prior461lNolCarryover: r.input.prior461lNolCarryover,
        retestPriorEblCarryforward: r.retestPriorEblCarryforward,
        otherBusinessIncome: r.input.otherBusinessIncome,
        netBusinessLossTested: r.netBusinessLossTested461l,
        disallowedEbl: r.tier4Disallowed461lEbl,
        nolCarryforwardForm172: r.nolCarryforwardForm172,
        nolTaxableIncomeCapPct: r.nolTaxableIncomeCapPct,
        form461SingleLineTrigger: r.form461SingleLineTriggerApplied,
        form461SingleLineAlert: r.form461SingleLineAlert,
        requiresBox20CodeAJ: r.requiresBox20CodeAJ,
      },
      netCurrentlyDeductibleLoss: r.netCurrentlyDeductibleLoss,
      bindingTier: r.bindingTier,
    })),
  };
}

export function formatLossLimitsMarkdown({ meta, rows, recon }) {
  const rls = recon.eblRules;
  const lines = [
    `# IRS 4-Tier Partner Loss Limitation Waterfall — Tax Year ${recon.taxYear}`,
    '',
    `- **Partnership:** ${meta.entityName} (${recon.partnerCount} partners)`,
    `- **Statutory Order:** Tier 1 \`§ 704(d)\` Outside Basis → Tier 2 \`§ 465\` At-Risk (Form 6198) → Tier 3 \`§ 469\` Passive (Form 8582) → Tier 4 \`§ 461(l)\` Excess Business Loss (Form 461)`,
    `- **${recon.taxYear} § 461(l) EBL Thresholds (${rls.authority}):** Single **${fmtCurrency(rls.singleCap)}** | MFJ **${fmtCurrency(rls.mfjCap)}** | Form 461 Single-Line Alert: **>${fmtCurrency(rls.form461SingleLineTrigger)}** | Prior EBL Re-Testing: **${rls.retestPriorEblCarryforward ? 'YES (P.L. 119-21 § 70601)' : 'NO (Pre-2026)'}**`,
    `- **Form 172 NOL Rule:** Disallowed Tier 4 § 461(l) EBL converts to an **${rls.nolTaxableIncomeCapPct}%-capped** IRC § 172(a)(2) NOL carryforward.`,
    `- **Entity Summary:** Tier 1 Suspended: **${fmtCurrency(recon.sumTier1Suspended704d)}** | Tier 2 Suspended: **${fmtCurrency(recon.sumTier2Suspended465)}** | Tier 3 Suspended: **${fmtCurrency(recon.sumTier3Suspended469)}** | Tier 4 Disallowed EBL (→ 80% NOL): **${fmtCurrency(recon.sumTier4Disallowed461l)}** | Net Deductible Loss: **${fmtCurrency(recon.sumNetDeductibleLoss)}**`,
    '',
    '| Code | Partner | Filing / Part. | CY Gross Loss | T1 §704(d) Susp | T2 §465 Susp | T3 §469 Susp | T4 §461(l) Cap | T4 EBL → 80% NOL | Net Deductible | Binding Tier | Box 20 AJ |',
    '| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- |',
  ];

  for (const r of rows) {
    lines.push(
      `| ${r.input.code} | ${r.input.name} | ${r.input.filingStatus.toUpperCase()} / ${r.input.participation} | ${fmtCurrency(r.currentYearGrossLoss)} | ${fmtCurrency(r.tier1Suspended704d)} | ${fmtCurrency(r.tier2Suspended465)} | ${fmtCurrency(r.tier3Suspended469)} | ${fmtCurrency(r.eblThresholdApplied)} | ${fmtCurrency(r.tier4Disallowed461lEbl)} | **${fmtCurrency(r.netCurrentlyDeductibleLoss)}** | ${r.bindingTier} | ${r.requiresBox20CodeAJ ? 'REQUIRED' : 'No'} |`,
    );
  }

  lines.push(
    `| **TOTAL** | **All Partners (${recon.partnerCount})** | — | — | **${fmtCurrency(recon.sumTier1Suspended704d)}** | **${fmtCurrency(recon.sumTier2Suspended465)}** | **${fmtCurrency(recon.sumTier3Suspended469)}** | — | **${fmtCurrency(recon.sumTier4Disallowed461l)}** | **${fmtCurrency(recon.sumNetDeductibleLoss)}** | **${recon.eblTriggeredCount} EBL** | **${recon.box20CodeAJCount} AJ** |`,
  );

  const ajRows = rows.filter((r) => r.requiresBox20CodeAJ);
  if (ajRows.length > 0) {
    lines.push('', `### Box 20 Code AJ & Form 461 Alerts (${recon.taxYear})`, '');
    for (const r of ajRows) {
      const detail =
        r.tier4Disallowed461lEbl > 0
          ? `Disallowed EBL **${fmtCurrency(r.tier4Disallowed461lEbl)}** converts to 80%-capped Form 172 NOL (cap: ${fmtCurrency(r.eblThresholdApplied)} vs 2025 ref ${fmtCurrency(r.eblPrior2025Ref)}).`
          : `Single-line loss (${fmtCurrency(Math.max(r.currentYearGrossLoss, r.tier3AllowedLoss))}) exceeds Form 461 >${fmtCurrency(r.form461SingleLineTriggerApplied)} alert threshold — attach Box 20 Code AJ statement.`;
      lines.push(`- **${r.input.code} (${r.input.name}):** ${detail}`);
    }
  }

  lines.push(
    '',
    '> Preparation utility only — not tax or legal advice. Verify Form 6198, Form 8582, Form 461, and IRC § 172 NOL carryforwards with a qualified CPA.',
  );

  return lines.join('\n');
}

// ============================================================================
// 3. K1 COMMAND (Per-Partner Schedule K-1 Box Summary)
// ============================================================================

export function buildK1Json({ meta, rows, recon }) {
  return {
    meta,
    reconciliation: {
      partnerCount: recon.partnerCount,
      profitPctSum: recon.profitPctSum,
      lossPctSum: recon.lossPctSum,
      capitalPctSum: recon.capitalPctSum,
      pctTieOutOk: recon.pctTieOutOk,
      itemLVariance: recon.itemLVariance,
      itemLTieOutOk: recon.itemLTieOutOk,
      sumBox1Ordinary: recon.sumBox1Ordinary,
      sumBox2Rental: recon.sumBox2Rental,
      sumBox4aServices: recon.sumBox4aServices,
      sumBox4bCapital: recon.sumBox4bCapital,
      sumBox4cGuaranteed: recon.sumBox4cGuaranteed,
      sumBox12Sec179: recon.sumBox12Sec179,
      sumBox14aSe: recon.sumBox14aSe,
      sumEndDebt: recon.sumEndDebt,
      sumEndingTaxCapital: recon.sumEndingTaxCapital,
      sumBox20ZQbi: recon.sumBox20ZQbi,
      sumBox20ZW2: recon.sumBox20ZW2,
      sumBox20ZUbia: recon.sumBox20ZUbia,
      sumEstimatedQbiDeduction: recon.sumEstimatedQbiDeduction,
      box20CodeAJCount: recon.box20CodeAJCount,
      latePenaltyPerMonth: recon.latePenaltyPerMonth,
    },
    partners: rows.map((r) => ({
      code: r.input.code,
      name: r.input.name,
      partnerType: r.input.partnerType,
      participation: r.input.participation,
      filingStatus: r.input.filingStatus,
      itemJ: {
        profitPct: r.input.profitPct,
        lossPct: r.input.lossPct,
        capitalPct: r.input.capitalPct,
      },
      boxes: {
        box1Ordinary: r.input.box1Ordinary,
        box2Rental: r.input.box2Rental,
        box4aGuaranteedServices: r.input.box4aGuaranteedServices,
        box4bGuaranteedCapital: r.input.box4bGuaranteedCapital,
        box4cGuaranteedTotal: r.box4cGuaranteedTotal,
        box5Interest: r.input.box5Interest,
        box6aDividends: r.input.box6aDividends,
        box9aLtcg: r.input.box9aLtcg,
        box12Sec179: r.input.box12Sec179,
        box14aSelfEmployment: r.box14aSelfEmployment,
        box18aTaxExempt: r.input.box18aTaxExempt,
        box18cNondeductible: r.input.box18cNondeductible,
        box19aCashDist: r.input.box19aCashDist,
        box19cPropertyDist: r.input.box19cPropertyDist,
      },
      itemK: {
        endRecourseDebt: r.input.endRecourseDebt,
        endQnrDebt: r.input.endQnrDebt,
        endNonrecourseDebt: r.input.endNonrecourseDebt,
        endTotalDebt: r.endTotalDebt,
      },
      itemL: {
        beginningTaxCapital: r.input.beginningTaxCapital,
        capitalContributed: r.input.capitalContributed,
        currentYearNetIncomeLoss: r.currentYearNetIncomeLoss,
        otherIncreaseDecrease: r.input.otherIncreaseDecrease,
        withdrawalsDistributions: r.withdrawalsDistributions,
        endingTaxCapital: r.endingTaxCapital,
        hasNegativeTaxCapital: r.hasNegativeTaxCapital,
      },
      box20: {
        codeZQbi: r.box20CodeZQbi,
        codeZW2Wages: r.box20CodeZW2Wages,
        codeZUbia: r.box20CodeZUbia,
        estimatedQbiDeduction20Pct: r.estimatedQbiDeduction20Pct,
        codeAJRequired: r.requiresBox20CodeAJ,
        form461SingleLineAlert: r.form461SingleLineAlert,
        tier4Disallowed461lEbl: r.tier4Disallowed461lEbl,
      },
      ptetShare: r.ptetShare,
    })),
  };
}

export function formatK1Markdown({ meta, rows, recon }) {
  const lines = [
    `# IRS Form 1065 Schedule K-1 Partner Summary (${meta.taxYear})`,
    '',
    `- **Partnership:** ${meta.entityName} (${meta.entityType} · ${meta.stateCode})`,
    `- **Filing Due Date:** ${meta.filingDueDate} (Form 7004 Extension: ${meta.extensionDueDate}) | **IRC § 6698 Late Penalty Exposure:** ${fmtCurrency(recon.latePenaltyPerMonth)}/month (${recon.partnerCount} × $${recon.eblRules.latePenaltyPerPartnerMonth})`,
    `- **Entity Item L Tie-Out:** **${fmtCurrencyExact(recon.itemLVariance)}** (${recon.itemLTieOutOk ? 'TIED' : 'VARIANCE'}) | **Ownership % Tie-Out:** ${fmtPct(recon.profitPctSum)} / ${fmtPct(recon.lossPctSum)} / ${fmtPct(recon.capitalPctSum)}`,
    '',
    '## Core Income, Guaranteed Payments, Section 179, SE & Capital/Debt Boxes',
    '',
    '| Code | Partner | Role | Box 1 Ord | Box 2 Rental | Box 4a Svc | Box 4b Cap | Box 4c Tot | Box 12 §179 | Box 14A SE | Item K Debt | Item L End Cap |',
    '| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
  ];

  for (const r of rows) {
    lines.push(
      `| ${r.input.code} | ${r.input.name} | ${r.input.partnerType} | ${fmtCurrency(r.input.box1Ordinary)} | ${fmtCurrency(r.input.box2Rental)} | ${fmtCurrency(r.input.box4aGuaranteedServices)} | ${fmtCurrency(r.input.box4bGuaranteedCapital)} | ${fmtCurrency(r.box4cGuaranteedTotal)} | ${fmtCurrency(r.input.box12Sec179)} | ${fmtCurrency(r.box14aSelfEmployment)} | ${fmtCurrency(r.endTotalDebt)} | ${fmtCurrency(r.endingTaxCapital)} |`,
    );
  }

  lines.push(
    `| **TOTAL** | **Entity Schedule K Totals** | **${recon.partnerCount}** | **${fmtCurrency(recon.sumBox1Ordinary)}** | **${fmtCurrency(recon.sumBox2Rental)}** | **${fmtCurrency(recon.sumBox4aServices)}** | **${fmtCurrency(recon.sumBox4bCapital)}** | **${fmtCurrency(recon.sumBox4cGuaranteed)}** | **${fmtCurrency(recon.sumBox12Sec179)}** | **${fmtCurrency(recon.sumBox14aSe)}** | **${fmtCurrency(recon.sumEndDebt)}** | **${fmtCurrency(recon.sumEndingTaxCapital)}** |`,
    '',
    '## Box 20 Code Z (§ 199A QBI) & Code AJ (§ 461(l) EBL Statement)',
    '',
    '| Code | Partner | P/L/C % | Box 20Z QBI | Box 20Z W-2 | Box 20Z UBIA | Est 20% QBI Ded | Box 20 Code AJ |',
    '| --- | --- | --- | ---: | ---: | ---: | ---: | --- |',
  );

  for (const r of rows) {
    lines.push(
      `| ${r.input.code} | ${r.input.name} | ${r.input.profitPct}/${r.input.lossPct}/${r.input.capitalPct}% | ${fmtCurrency(r.box20CodeZQbi)} | ${fmtCurrency(r.box20CodeZW2Wages)} | ${fmtCurrency(r.box20CodeZUbia)} | ${fmtCurrency(r.estimatedQbiDeduction20Pct)} | ${r.requiresBox20CodeAJ ? 'REQUIRED' : 'No'} |`,
    );
  }

  lines.push(
    `| **TOTAL** | **Entity Totals** | **${recon.profitPctSum}/${recon.lossPctSum}/${recon.capitalPctSum}%** | **${fmtCurrency(recon.sumBox20ZQbi)}** | **${fmtCurrency(recon.sumBox20ZW2)}** | **${fmtCurrency(recon.sumBox20ZUbia)}** | **${fmtCurrency(recon.sumEstimatedQbiDeduction)}** | **${recon.box20CodeAJCount} Required** |`,
    '',
    '> Box 20 Code Z excludes Guaranteed Payments per IRC § 199A(c)(4). Box 14A includes Box 1 + Box 4a for GPs and Box 4a only for LPs / Profits-Interest partners per IRC § 1402(a)(13). Preparation utility only — not tax or legal advice.',
  );

  return lines.join('\n');
}

export function formatK1Csv({ rows, recon }) {
  const header = [
    'code',
    'name',
    'partnerType',
    'participation',
    'filingStatus',
    'profitPct',
    'lossPct',
    'capitalPct',
    'box1Ordinary',
    'box2Rental',
    'box4aGuaranteedServices',
    'box4bGuaranteedCapital',
    'box4cGuaranteedTotal',
    'box12Sec179',
    'box14aSelfEmployment',
    'itemKEndRecourse',
    'itemKEndQnr',
    'itemKEndNonrecourse',
    'itemKEndTotalDebt',
    'itemLBegTaxCapital',
    'itemLEndTaxCapital',
    'box20CodeZQbi',
    'box20CodeZW2Wages',
    'box20CodeZUbia',
    'estimatedQbiDeduction20Pct',
    'box20CodeAJRequired',
  ];

  const dataRows = rows.map((r) => [
    r.input.code,
    r.input.name,
    r.input.partnerType,
    r.input.participation,
    r.input.filingStatus,
    r.input.profitPct,
    r.input.lossPct,
    r.input.capitalPct,
    r.input.box1Ordinary,
    r.input.box2Rental,
    r.input.box4aGuaranteedServices,
    r.input.box4bGuaranteedCapital,
    r.box4cGuaranteedTotal,
    r.input.box12Sec179,
    r.box14aSelfEmployment,
    r.input.endRecourseDebt,
    r.input.endQnrDebt,
    r.input.endNonrecourseDebt,
    r.endTotalDebt,
    r.input.beginningTaxCapital,
    r.endingTaxCapital,
    r.box20CodeZQbi,
    r.box20CodeZW2Wages,
    r.box20CodeZUbia,
    r.estimatedQbiDeduction20Pct,
    r.requiresBox20CodeAJ ? 'REQUIRED' : 'NO',
  ]);

  const totalRow = [
    'TOTAL',
    `Entity Tie-Out Variance: ${recon.itemLVariance.toFixed(2)}`,
    `${recon.partnerCount} partners`,
    '',
    '',
    recon.profitPctSum,
    recon.lossPctSum,
    recon.capitalPctSum,
    recon.sumBox1Ordinary,
    recon.sumBox2Rental,
    recon.sumBox4aServices,
    recon.sumBox4bCapital,
    recon.sumBox4cGuaranteed,
    recon.sumBox12Sec179,
    recon.sumBox14aSe,
    recon.sumEndRecourse,
    recon.sumEndQnr,
    recon.sumEndNonrecourse,
    recon.sumEndDebt,
    recon.sumBeginningTaxCapital,
    recon.sumEndingTaxCapital,
    recon.sumBox20ZQbi,
    recon.sumBox20ZW2,
    recon.sumBox20ZUbia,
    recon.sumEstimatedQbiDeduction,
    `${recon.box20CodeAJCount} REQUIRED`,
  ];

  return toCsv([header, ...dataRows, totalRow]);
}
