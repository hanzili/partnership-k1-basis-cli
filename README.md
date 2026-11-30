# partnership-k1-basis-cli

A zero-dependency, 100% offline Node.js CLI & ESM library (`partnership-k1-basis`) for CPAs, tax preparers, real estate syndicators, and partnership fund controllers assembling **2026 IRS Form 1065 / Schedule K-1** workpapers — with **zero partner PII, SSN/EINs, or financial ledgers uploaded to any server**:

1. **Schedule K-1 Item L Tax Basis Capital & § 705 Outside Tax Basis (`basis`):** Computes per-partner **Item L Tax Basis Capital Account** rollforwards with an exact **`$0.00` entity tie-out** check (plus 100.00% Profit / Loss / Capital ownership tie-out), **Item K** liability share (`Recourse` + `Qualified Nonrecourse Financing (§ 465(b)(6))` + `General Nonrecourse` + deemed `§ 752(a)/(b)` debt changes), and **IRC § 705 Outside Tax Basis** in mandatory IRS ordering (Increases → Cash & Deemed Debt Distributions → Property Distributions → Nondeductible Expenses → Losses) with automatic **`§ 731(a)` excess-distribution capital gain** alerts and negative tax capital flags.
2. **Strict 4-Tier IRS Partner Loss Limitation Engine (`loss-limits`):** Evaluates partner losses in strict mandatory IRS order:
   - **Tier 1 — Outside Tax Basis (`IRC § 704(d)`):** Limits current-year gross losses + prior `§ 704(d)` carryovers to pre-loss outside basis; floors ending outside basis at `$0`.
   - **Tier 2 — At-Risk Limitation (`IRC § 465` / Form 6198):** Includes **Recourse** and **Qualified Nonrecourse Financing (QNR)** debt while excluding **General Nonrecourse** debt from at-risk basis.
   - **Tier 3 — Passive Activity Loss (`IRC § 469` / Form 8582):** Limits passive limited partners to passive income offsets and tracks suspended passive loss carryforwards.
   - **Tier 4 — Excess Business Loss (`IRC § 461(l)` / Form 461):** Enforces **2026 thresholds** (**Rev. Proc. 2025-32 § 4.31 & P.L. 119-21 § 70601**: **`$256,000` Single / `$512,000` MFJ**, down from **`$313,000` / `$626,000` in 2025** via `--year 2025`), re-tests prior EBL carryforwards under P.L. 119-21 § 70601, flags the **`>$128,000` Form 461 single-line alert** & **Box 20 Code AJ** statement requirement, and converts disallowed EBL to an **80%-capped IRC § 172(a)(2) NOL carryforward**.
3. **Per-Partner Schedule K-1 Box Summary (`k1`):** Outputs Schedule K-1 **Boxes 1, 2, 4a, 4b, 4c, 12, 14A** (`IRC § 1402(a)(13)` GP vs LP/Profits-Interest self-employment rules), **Item K** debt share, **Item L** tax basis capital, **Box 20 Code Z** (`§ 199A` QBI excluding Guaranteed Payments per `§ 199A(c)(4)`, plus W-2 wages & UBIA shares), **Box 20 Code AJ**, and **IRC § 6698** late-filing penalty exposure (`$255/partner/month` in 2026).

> **Prefer an interactive browser-local Form 1065 / Schedule K-1 capital account workbook, 4-tier loss waterfall simulator, and CPA-ready 6-sheet Excel (`.xlsx`) / PDF workpaper pack (zero partner data leaves your browser)?** Use **[K1PartnerSheet (`https://k1sheet.hanzilla.co`)](https://k1sheet.hanzilla.co)**.

## Quick Usage

Requires Node.js `>= 18.0.0` (zero runtime dependencies — no `npm install` needed).

```bash
# 1. Item L Tax Basis Capital ($0.00 tie-out) + § 705 Outside Tax Basis & § 731(a) alerts
node bin/cli.mjs basis samples/partnership_2026.json
node bin/cli.mjs basis samples/partnership_2026.json --format csv -o out/basis_2026.csv
node bin/cli.mjs basis samples/partnership_2026.json --format json

# 2. Strict 4-tier IRS loss limits (§ 704(d) -> § 465 -> § 469 -> § 461(l)) — 2026 vs 2025
node bin/cli.mjs loss-limits samples/partnership_2026.json --year 2026
node bin/cli.mjs loss-limits samples/partnership_2026.json --year 2025 --format json

# 3. Per-partner Schedule K-1 summary (Boxes 1, 2, 4a/4b/4c, 12, 14A, Item K/L, Box 20 Z/AJ)
node bin/cli.mjs k1 samples/partnership_2026.json
node bin/cli.mjs k1 samples/partnership_2026.json --format csv -o out/k1_summary_2026.csv
node bin/cli.mjs k1 samples/partnership_2026.json --format json
```

### Sample Output (`basis` & `loss-limits`)

```markdown
# IRS Form 1065 Schedule K-1 — Item L Tax Basis Capital & § 705 Outside Basis (2026)

- **Partnership:** Summit Ridge Multifamily & Ops LLC (Real Estate & Operating LLC · CA)
- **Partners:** 6 | **Ownership Tie-Out (P/L/C %):** 100.00% / 100.00% / 100.00% (PASS)
- **Entity Item L Capital Tie-Out:** Ending $1,044,500.00 vs Expected $1,044,500.00 | **Variance:** **$0.00** (PASS)
- **Alerts:** Negative Item L Capital Accounts: **2** | § 731(a) Excess-Distribution Capital Gain Triggers: **1** (Total Gain: **$45,900**)
```

```markdown
# IRS 4-Tier Partner Loss Limitation Waterfall — Tax Year 2026

- **2026 § 461(l) EBL Thresholds (Rev. Proc. 2025-32 § 4.31 & P.L. 119-21 § 70601):** Single **$256,000** | MFJ **$512,000** | Form 461 Single-Line Alert: **>$128,000** | Prior EBL Re-Testing: **YES (P.L. 119-21 § 70601)**
- **Entity Summary:** Tier 1 Suspended: **$36,000** | Tier 2 Suspended: **$61,500** | Tier 3 Suspended: **$134,000** | Tier 4 Disallowed EBL (→ 80% NOL): **$144,000** | Net Deductible Loss: **$882,000**
```

## Programmatic Library API

```js
import fs from 'node:fs';
import {
  evaluatePartnership,
  computePartner,
  STATUTORY_2026,
} from './src/index.mjs';

const rawJson = fs.readFileSync('samples/partnership_2026.json', 'utf8');

// Full 2026 partnership evaluation (Item L tie-out + § 705 + 4-tier loss limits + K-1 boxes)
const res2026 = evaluatePartnership(rawJson, { year: 2026 });
console.log(res2026.recon.itemLVariance);          // 0 ($0.00 entity tie-out)
console.log(res2026.recon.sumSec731aGain);         // 45900
console.log(res2026.recon.sumTier4Disallowed461l); // 144000 ($62K Single + $82K MFJ)

// Compare against 2025 pre-P.L. 119-21 § 461(l) thresholds ($313K Single / $626K MFJ)
const res2025 = evaluatePartnership(rawJson, { year: 2025 });
console.log(res2025.recon.sumTier4Disallowed461l); // 5000

// Single-partner calculation
const partner = computePartner({
  code: 'P-01',
  name: 'Example Managing GP',
  partnerType: 'GP',
  participation: 'active',
  filingStatus: 'single',
  beginningTaxCapital: 400000,
  beginningOutsideBasis: 500000,
  box2Rental: -310000,
});
console.log(partner.eblThresholdApplied);   // 256000 (STATUTORY_2026.EBL_SINGLE_2026)
console.log(partner.tier4Disallowed461lEbl); // 54000 (converts to 80%-capped Form 172 NOL)
console.log(partner.requiresBox20CodeAJ);    // true
```

## Important Tax Preparation & Non-Tax-Advice Disclaimer

`partnership-k1-basis-cli` is an **offline workpaper preparation and calculation utility** — it is **not** legal, accounting, or tax advice, and it does **not** prepare or file IRS Form 1065 / Schedule K-1 returns or substitute for a qualified CPA, Enrolled Agent, or tax attorney.

- Always verify final Schedule K-1 Item K liability allocations (`IRC § 752`), Item L Tax Basis Capital Account methods (`IRS Form 1065 Instructions`), outside tax basis (`IRC § 705`), `§ 731(a)` distribution gain, Form 6198 (`§ 465`), Form 8582 (`§ 469`), Form 461 (`§ 461(l)` / P.L. 119-21 § 70601), `§ 172` NOL carryforwards, `§ 199A` QBI statements, and state PTET/conformity rules with a qualified tax professional before filing.
- All entity and partner records in `samples/partnership_2026.json` are 100% synthetic fictional test data with zero real taxpayer identifiers.

## Running Tests

```bash
npm test
# or
node --test
```

## License

MIT — see [LICENSE](LICENSE).
