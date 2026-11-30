import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import {
  EBL_RULES_BY_YEAR,
  STATUTORY_2026,
  computePartner,
  evaluatePartnership,
  getEblRulesForYear,
} from '../src/index.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CLI_PATH = path.join(ROOT, 'bin', 'cli.mjs');
const SAMPLE_JSON_PATH = path.join(ROOT, 'samples', 'partnership_2026.json');
const SAMPLE_RAW = fs.readFileSync(SAMPLE_JSON_PATH, 'utf8');

test('1. Verified 2026 & 2025 IRS statutory constants match Rev. Proc. 2025-32 & P.L. 119-21', () => {
  assert.equal(STATUTORY_2026.EBL_SINGLE_2026, 256000);
  assert.equal(STATUTORY_2026.EBL_MFJ_2026, 512000);
  assert.equal(STATUTORY_2026.EBL_SINGLE_2025, 313000);
  assert.equal(STATUTORY_2026.EBL_MFJ_2025, 626000);
  assert.equal(STATUTORY_2026.FORM_461_SINGLE_LINE_TRIGGER, 128000);
  assert.equal(STATUTORY_2026.NOL_TAXABLE_INCOME_CAP_PCT, 80);
  assert.equal(STATUTORY_2026.FORM_1065_LATE_PENALTY_PER_PARTNER_MONTH_2026, 255);

  const rules2026 = getEblRulesForYear(2026);
  assert.equal(rules2026.singleCap, 256000);
  assert.equal(rules2026.mfjCap, 512000);
  assert.equal(rules2026.form461SingleLineTrigger, 128000);
  assert.equal(rules2026.retestPriorEblCarryforward, true);

  const rules2025 = getEblRulesForYear(2025);
  assert.equal(rules2025.singleCap, 313000);
  assert.equal(rules2025.mfjCap, 626000);
  assert.equal(rules2025.form461SingleLineTrigger, 156500);
  assert.equal(rules2025.retestPriorEblCarryforward, false);
  assert.equal(EBL_RULES_BY_YEAR[2026].singleCap, 256000);
  assert.throws(() => getEblRulesForYear(2024), RangeError);
});

test('2. Entity Item L Tax Basis Capital Account ties out to exact $0.00 variance and 100% ownership', () => {
  const { rows, recon } = evaluatePartnership(SAMPLE_RAW);

  assert.equal(recon.partnerCount, 6);
  assert.equal(recon.profitPctSum, 100);
  assert.equal(recon.lossPctSum, 100);
  assert.equal(recon.capitalPctSum, 100);
  assert.equal(recon.pctTieOutOk, true);

  assert.equal(recon.itemLVariance, 0);
  assert.equal(recon.itemLTieOutOk, true);
  assert.equal(recon.sumEndingTaxCapital, recon.expectedEndingTaxCapital);

  // Verify specific partner Item L ending tax capital balances
  const byCode = Object.fromEntries(rows.map((r) => [r.input.code, r]));
  assert.equal(byCode['P-01'].currentYearNetIncomeLoss, 69300);
  assert.equal(byCode['P-01'].endingTaxCapital, 459300);
  assert.equal(byCode['P-02'].endingTaxCapital, 398600);
  assert.equal(byCode['P-03'].endingTaxCapital, 155500);
  assert.equal(byCode['P-05'].endingTaxCapital, -122400);
  assert.equal(byCode['P-05'].hasNegativeTaxCapital, true);
  assert.equal(byCode['P-06'].endingTaxCapital, -90100);
  assert.equal(byCode['P-06'].hasNegativeTaxCapital, true);
  assert.equal(recon.negativeCapitalCount, 2);
});

test('3. § 705 Outside Tax Basis ordering & § 731(a) excess-distribution capital gain (P-05 refi cash + deemed debt drop)', () => {
  const { rows, recon } = evaluatePartnership(SAMPLE_RAW);
  const p05 = rows.find((r) => r.input.code === 'P-05');

  // Beg Outside Basis $95,000 + Box 5 Interest $1,100 = $96,100 tentative basis before distributions
  // Cash Dist $132,000 + Deemed § 752(b) Debt Drop $10,000 ($50K -> $40K) = $142,000
  // § 731(a) Gain = $142,000 - $96,100 = $45,900
  assert.equal(p05.begTotalDebt, 50000);
  assert.equal(p05.endTotalDebt, 40000);
  assert.equal(p05.netDebtChange, -10000);
  assert.equal(p05.deemedDebtDistribution, 10000);
  assert.equal(p05.tentativeBasisBeforeDist, 96100);
  assert.equal(p05.totalCashAndDeemedDist, 142000);
  assert.equal(p05.sec731aCapitalGain, 45900);
  assert.equal(p05.basisAfterCashDist, 0);
  assert.equal(p05.basisAvailableForLosses, 0);
  assert.equal(p05.endingOutsideBasis, 0);
  assert.equal(p05.tier1Suspended704d, 36000);
  assert.equal(p05.bindingTier, 'Tier 1: § 704(d) Basis');
  assert.equal(recon.sec731aAlertCount, 1);
  assert.equal(recon.sumSec731aGain, 45900);
});

test('4. § 705 ordering: property distributions (Box 19C) & nondeductible (Box 18C) reduce basis after cash without triggering § 731(a) gain', () => {
  const computed = computePartner({
    code: 'T-PROP',
    name: 'Property Dist Test LP',
    partnerType: 'LP',
    participation: 'active',
    filingStatus: 'single',
    beginningTaxCapital: 50000,
    beginningOutsideBasis: 50000,
    box19aCashDist: 20000,
    box19cPropertyDist: 40000, // exceeds remaining $30K basis -> reduces to $0, NO § 731(a) gain
    box18cNondeductible: 2000,
    box1Ordinary: -10000,
  });

  assert.equal(computed.tentativeBasisBeforeDist, 50000);
  assert.equal(computed.sec731aCapitalGain, 0);
  assert.equal(computed.basisAfterCashDist, 30000);
  assert.equal(computed.propertyDistBasisReduction, 30000);
  assert.equal(computed.basisAfterAllDist, 0);
  assert.equal(computed.nondeductibleReduction, 0);
  assert.equal(computed.basisAvailableForLosses, 0);
  assert.equal(computed.tier1Suspended704d, 10000);
  assert.equal(computed.endingOutsideBasis, 0);
});

test('5. Tier 1 § 704(d) Basis limitation incorporates prior 704(d) carryover and floors ending outside basis at $0', () => {
  const computed = computePartner({
    code: 'T-704D',
    name: 'Basis Constrained Partner',
    partnerType: 'GP',
    participation: 'active',
    filingStatus: 'single',
    beginningTaxCapital: 30000,
    beginningOutsideBasis: 30000,
    box1Ordinary: -25000,
    box12Sec179: 15000,
    prior704dCarryover: 10000,
  });

  assert.equal(computed.currentYearGrossLoss, 40000);
  assert.equal(computed.totalLossToTestTier1, 50000);
  assert.equal(computed.tier1AllowedLoss, 30000);
  assert.equal(computed.tier1Suspended704d, 20000);
  assert.equal(computed.endingOutsideBasis, 0);
  assert.equal(computed.bindingTier, 'Tier 1: § 704(d) Basis');
});

test('6. Tier 2 § 465 At-Risk includes Recourse & QNR debt, excludes General Nonrecourse debt (P-06)', () => {
  const { rows } = evaluatePartnership(SAMPLE_RAW);
  const p01 = rows.find((r) => r.input.code === 'P-01');
  const p02 = rows.find((r) => r.input.code === 'P-02');
  const p06 = rows.find((r) => r.input.code === 'P-06');

  // P-01 has Recourse debt ($420K): fully included in At-Risk
  assert.equal(p01.atRiskAmountAvailable, p01.basisAvailableForLosses);
  assert.equal(p01.tier2Suspended465, 0);

  // P-02 has Qualified Nonrecourse Financing ($680K): fully included in At-Risk (§ 465(b)(6))
  assert.equal(p02.atRiskAmountAvailable, p02.basisAvailableForLosses);
  assert.equal(p02.tier2Suspended465, 0);

  // P-06 has $120K general Nonrecourse debt: grants § 704(d) basis ($71,900), so $50,500 passes Tier 1,
  // but general nonrecourse is excluded from § 465 At-Risk -> $0 At-Risk -> suspends $50,500 + $11,000 prior = $61,500
  assert.equal(p06.basisAvailableForLosses, 71900);
  assert.equal(p06.totalLossToTestTier1, 50500);
  assert.equal(p06.tier1AllowedLoss, 50500);
  assert.equal(p06.tier1Suspended704d, 0);
  assert.equal(p06.endingOutsideBasis, 21400);
  assert.equal(p06.atRiskAmountAvailable, 0);
  assert.equal(p06.totalLossToTestTier2, 61500);
  assert.equal(p06.tier2AllowedLoss, 0);
  assert.equal(p06.tier2Suspended465, 61500);
  assert.equal(p06.netCurrentlyDeductibleLoss, 0);
  assert.equal(p06.bindingTier, 'Tier 2: § 465 At-Risk');
});

test('7. Tier 3 § 469 Passive Activity Loss limits passive LP to passive income offset + tracks prior carryover (P-02)', () => {
  const { rows } = evaluatePartnership(SAMPLE_RAW);
  const p02 = rows.find((r) => r.input.code === 'P-02');

  // $162K CY rental loss + $24K prior § 469 carryover = $186K tested vs $52K otherPassiveIncome
  assert.equal(p02.totalLossToTestTier3, 186000);
  assert.equal(p02.passiveIncomeOffset, 52000);
  assert.equal(p02.tier3AllowedLoss, 52000);
  assert.equal(p02.tier3Suspended469, 134000);
  assert.equal(p02.netCurrentlyDeductibleLoss, 52000);
  assert.equal(p02.bindingTier, 'Tier 3: § 469 Passive');
});

test('8. Tier 4 2026 § 461(l) EBL enforces $256,000 Single (P-03) and $512,000 MFJ (P-04) caps + 80% NOL carryforward', () => {
  const { rows, recon } = evaluatePartnership(SAMPLE_RAW, { year: 2026 });
  const p03 = rows.find((r) => r.input.code === 'P-03');
  const p04 = rows.find((r) => r.input.code === 'P-04');

  // P-03 Single Active RE Pro: $318K loss vs $256K cap -> $62K disallowed -> 80% NOL
  assert.equal(p03.eblThresholdApplied, 256000);
  assert.equal(p03.tier4Disallowed461lEbl, 62000);
  assert.equal(p03.nolCarryforwardForm172, 62000);
  assert.equal(p03.nolTaxableIncomeCapPct, 80);
  assert.equal(p03.netCurrentlyDeductibleLoss, 256000);
  assert.equal(p03.bindingTier, 'Tier 4: § 461(l) 2026 EBL');
  assert.equal(p03.requiresBox20CodeAJ, true);

  // P-04 MFJ Active RE Pro: $594K loss vs $512K cap -> $82K disallowed -> 80% NOL
  assert.equal(p04.eblThresholdApplied, 512000);
  assert.equal(p04.tier4Disallowed461lEbl, 82000);
  assert.equal(p04.nolCarryforwardForm172, 82000);
  assert.equal(p04.netCurrentlyDeductibleLoss, 512000);
  assert.equal(p04.bindingTier, 'Tier 4: § 461(l) 2026 EBL');
  assert.equal(p04.requiresBox20CodeAJ, true);

  assert.equal(recon.eblTriggeredCount, 2);
  assert.equal(recon.sumTier4Disallowed461l, 144000);
});

test('9. Year switch (--year 2025) applies $313,000 Single / $626,000 MFJ caps and shows exact delta vs 2026', () => {
  const { rows, recon } = evaluatePartnership(SAMPLE_RAW, { year: 2025 });
  const p03 = rows.find((r) => r.input.code === 'P-03');
  const p04 = rows.find((r) => r.input.code === 'P-04');

  // In 2025: P-03 ($318K vs $313K cap) has only $5K disallowed (vs $62K in 2026)
  assert.equal(p03.eblThresholdApplied, 313000);
  assert.equal(p03.tier4Disallowed461lEbl, 5000);
  assert.equal(p03.netCurrentlyDeductibleLoss, 313000);
  assert.equal(p03.bindingTier, 'Tier 4: § 461(l) 2025 EBL');

  // In 2025: P-04 ($594K vs $626K cap) has $0 disallowed (fully deductible vs $82K disallowed in 2026)
  assert.equal(p04.eblThresholdApplied, 626000);
  assert.equal(p04.tier4Disallowed461lEbl, 0);
  assert.equal(p04.netCurrentlyDeductibleLoss, 594000);
  assert.equal(p04.bindingTier, 'None');

  assert.equal(recon.eblTriggeredCount, 1);
  assert.equal(recon.sumTier4Disallowed461l, 5000);
});

test('10. P.L. 119-21 § 70601 re-tests prior § 461(l) EBL carryforwards in 2026 (and applies otherBusinessIncome offset)', () => {
  const input = {
    code: 'T-EBL-RETEST',
    name: 'Prior EBL Carryforward Partner',
    partnerType: 'GP',
    participation: 'active',
    filingStatus: 'single',
    beginningTaxCapital: 500000,
    beginningOutsideBasis: 500000,
    box1Ordinary: -240000,
    prior461lNolCarryover: 80000,
    otherBusinessIncome: 20000,
  };

  // 2026: netBusinessLossTested = 240K + 80K - 20K = 300K vs 256K cap -> 44K disallowed
  const r2026 = computePartner(input, {}, { year: 2026 });
  assert.equal(r2026.retestPriorEblCarryforward, true);
  assert.equal(r2026.netBusinessLossTested461l, 300000);
  assert.equal(r2026.tier4Disallowed461lEbl, 44000);
  assert.equal(r2026.netCurrentlyDeductibleLoss, 196000);

  // 2025: prior EBL NOT re-tested -> netBusinessLossTested = 240K - 20K = 220K vs 313K cap -> $0 disallowed
  const r2025 = computePartner(input, {}, { year: 2025 });
  assert.equal(r2025.retestPriorEblCarryforward, false);
  assert.equal(r2025.netBusinessLossTested461l, 220000);
  assert.equal(r2025.tier4Disallowed461lEbl, 0);
  assert.equal(r2025.netCurrentlyDeductibleLoss, 240000);
});

test('11. Form 461 >$128,000 single-line trigger flags Box 20 Code AJ even when Tier 3 passive rules cap deduction', () => {
  const { rows, recon } = evaluatePartnership(SAMPLE_RAW, { year: 2026 });
  const p02 = rows.find((r) => r.input.code === 'P-02');
  const p01 = rows.find((r) => r.input.code === 'P-01');

  // P-02 has -$162K Box 2 Rental (> $128K trigger), even though Tier 4 EBL disallowed is $0
  assert.equal(p02.tier4Disallowed461lEbl, 0);
  assert.equal(p02.form461SingleLineAlert, true);
  assert.equal(p02.requiresBox20CodeAJ, true);

  // P-01 has $62K gross loss (<= $128K trigger) -> no Form 461 alert, no Code AJ
  assert.equal(p01.form461SingleLineAlert, false);
  assert.equal(p01.requiresBox20CodeAJ, false);

  // Sample 2026 triggers Box 20 Code AJ for P-02, P-03, P-04
  assert.equal(recon.form461AlertCount, 3);
  assert.equal(recon.box20CodeAJCount, 3);
});

test('12. K-1 Boxes 4c, 14A Self-Employment (§ 1402(a)(13)), and Box 20 Code Z QBI (§ 199A(c)(4)) match IRS rules', () => {
  const { rows, recon } = evaluatePartnership(SAMPLE_RAW);
  const byCode = Object.fromEntries(rows.map((r) => [r.input.code, r]));

  // Box 4c = 4a + 4b
  assert.equal(byCode['P-01'].box4cGuaranteedTotal, 145000);
  assert.equal(byCode['P-02'].box4cGuaranteedTotal, 48000);
  assert.equal(byCode['P-06'].box4cGuaranteedTotal, 62000);

  // Box 14A Self-Employment: GP = Box 1 + Box 4a; LP & ProfitsInterest = Box 4a only
  assert.equal(byCode['P-01'].box14aSelfEmployment, 257000); // 112,000 + 145,000
  assert.equal(byCode['P-02'].box14aSelfEmployment, 0);      // LP with Box 4b only
  assert.equal(byCode['P-06'].box14aSelfEmployment, 62000);  // ProfitsInterest: Box 4a only (excludes -$42K Box 1)

  // Box 20 Code Z QBI: excludes Guaranteed Payments ($145K), Interest, LTCG; includes Box 1 + Box 2 - Box 12
  assert.equal(byCode['P-01'].box20CodeZQbi, 50000);         // 112,000 - 48,000 - 14,000
  assert.equal(byCode['P-01'].box20CodeZW2Wages, 128000);    // 640,000 * 20%
  assert.equal(byCode['P-01'].box20CodeZUbia, 1237500);      // 8,250,000 * 15%
  assert.equal(byCode['P-01'].estimatedQbiDeduction20Pct, 10000);

  // Entity IRC § 6698 late-filing penalty exposure: 6 partners * $255 = $1,530/month
  assert.equal(recon.latePenaltyPerMonth2026, 1530);
});

test('13. CLI integration: `basis` supports markdown, json, csv, and -o file output', () => {
  const mdOut = execFileSync(process.execPath, [CLI_PATH, 'basis', SAMPLE_JSON_PATH], {
    encoding: 'utf8',
  });
  assert.match(mdOut, /Item L Tax Basis Capital & § 705 Outside Basis/);
  assert.match(mdOut, /\$0\.00/);
  assert.match(mdOut, /\$45,900/);

  const jsonOut = execFileSync(
    process.execPath,
    [CLI_PATH, 'basis', SAMPLE_JSON_PATH, '--format', 'json'],
    { encoding: 'utf8' },
  );
  const parsed = JSON.parse(jsonOut);
  assert.equal(parsed.tieOut.itemLVariance, 0);
  assert.equal(parsed.tieOut.itemLTieOutOk, true);
  assert.equal(parsed.totals.sumSec731aGain, 45900);
  assert.equal(parsed.partners.length, 6);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'k1-basis-cli-'));
  const csvPath = path.join(tmpDir, 'basis.csv');
  execFileSync(
    process.execPath,
    [CLI_PATH, 'basis', SAMPLE_JSON_PATH, '--format', 'csv', '-o', csvPath],
    { encoding: 'utf8' },
  );
  const csvText = fs.readFileSync(csvPath, 'utf8');
  const lines = csvText.trim().split('\n');
  assert.equal(lines.length, 8); // header + 6 partners + TOTAL row
  assert.match(lines[0], /endingTaxCapital/);
  assert.match(lines[0], /sec731aCapitalGain/);
  assert.match(lines.at(-1), /^TOTAL,/);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('14. CLI integration: `loss-limits` supports --year 2026 vs --year 2025 in markdown and json', () => {
  const md2026 = execFileSync(
    process.execPath,
    [CLI_PATH, 'loss-limits', SAMPLE_JSON_PATH, '--year', '2026'],
    { encoding: 'utf8' },
  );
  assert.match(md2026, /Tax Year 2026/);
  assert.match(md2026, /\$256,000/);
  assert.match(md2026, /\$512,000/);
  assert.match(md2026, />\$128,000 alert threshold/);
  assert.match(md2026, /80%-capped/);

  const json2026 = JSON.parse(
    execFileSync(
      process.execPath,
      [CLI_PATH, 'loss-limits', SAMPLE_JSON_PATH, '--year', '2026', '--format', 'json'],
      { encoding: 'utf8' },
    ),
  );
  assert.equal(json2026.statutory.singleCap, 256000);
  assert.equal(json2026.totals.sumTier4Disallowed461l, 144000);

  const json2025 = JSON.parse(
    execFileSync(
      process.execPath,
      [CLI_PATH, 'loss-limits', SAMPLE_JSON_PATH, '--year', '2025', '--format', 'json'],
      { encoding: 'utf8' },
    ),
  );
  assert.equal(json2025.statutory.singleCap, 313000);
  assert.equal(json2025.statutory.mfjCap, 626000);
  assert.equal(json2025.totals.sumTier4Disallowed461l, 5000);
});

test('15. CLI integration: `k1` outputs complete Schedule K-1 summary in markdown, json, and csv', () => {
  const mdOut = execFileSync(process.execPath, [CLI_PATH, 'k1', SAMPLE_JSON_PATH], {
    encoding: 'utf8',
  });
  assert.match(mdOut, /Schedule K-1 Partner Summary/);
  assert.match(mdOut, /Box 20 Code Z/);
  assert.match(mdOut, /Box 20 Code AJ/);
  assert.match(mdOut, /\$257,000/);

  const jsonOut = JSON.parse(
    execFileSync(process.execPath, [CLI_PATH, 'k1', SAMPLE_JSON_PATH, '--format', 'json'], {
      encoding: 'utf8',
    }),
  );
  assert.equal(jsonOut.reconciliation.itemLVariance, 0);
  assert.equal(jsonOut.reconciliation.sumBox4cGuaranteed, 255000);
  assert.equal(jsonOut.reconciliation.box20CodeAJCount, 3);
  assert.equal(jsonOut.partners[0].boxes.box14aSelfEmployment, 257000);
  assert.equal(jsonOut.partners[0].box20.codeZQbi, 50000);

  const csvOut = execFileSync(
    process.execPath,
    [CLI_PATH, 'k1', SAMPLE_JSON_PATH, '--format', 'csv'],
    { encoding: 'utf8' },
  );
  const lines = csvOut.trim().split('\n');
  assert.equal(lines.length, 8);
  assert.match(lines[0], /box4cGuaranteedTotal/);
  assert.match(lines[0], /box20CodeZQbi/);
  assert.match(lines[0], /box20CodeAJRequired/);
});

test('16. CLI flags & error handling: --help, --version, missing file, bad format, bad year, unknown command', () => {
  const helpRes = spawnSync(process.execPath, [CLI_PATH, '--help'], { encoding: 'utf8' });
  assert.equal(helpRes.status, 0);
  assert.match(helpRes.stdout, /partnership-k1-basis/);

  const verRes = spawnSync(process.execPath, [CLI_PATH, '--version'], { encoding: 'utf8' });
  assert.equal(verRes.status, 0);
  assert.equal(verRes.stdout.trim(), '1.0.0');

  const missingFile = spawnSync(process.execPath, [CLI_PATH, 'basis', 'does-not-exist.json'], {
    encoding: 'utf8',
  });
  assert.equal(missingFile.status, 1);
  assert.match(missingFile.stderr, /Input file not found/);

  const badFormat = spawnSync(
    process.execPath,
    [CLI_PATH, 'loss-limits', SAMPLE_JSON_PATH, '--format', 'xml'],
    { encoding: 'utf8' },
  );
  assert.equal(badFormat.status, 1);
  assert.match(badFormat.stderr, /Invalid --format/);

  const badYear = spawnSync(
    process.execPath,
    [CLI_PATH, 'loss-limits', SAMPLE_JSON_PATH, '--year', '2023'],
    { encoding: 'utf8' },
  );
  assert.equal(badYear.status, 1);
  assert.match(badYear.stderr, /Invalid --year/);

  const badCmd = spawnSync(process.execPath, [CLI_PATH, 'unknown-cmd', SAMPLE_JSON_PATH], {
    encoding: 'utf8',
  });
  assert.equal(badCmd.status, 1);
  assert.match(badCmd.stderr, /Unknown command/);
});
