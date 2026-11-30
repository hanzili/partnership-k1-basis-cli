#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {
  buildBasisJson,
  buildK1Json,
  buildLossLimitsJson,
  evaluatePartnership,
  formatBasisCsv,
  formatBasisMarkdown,
  formatK1Csv,
  formatK1Markdown,
  formatLossLimitsMarkdown,
} from '../src/index.mjs';

const VERSION = '1.0.0';

function printHelp() {
  console.log(`partnership-k1-basis v${VERSION}
Zero-dependency, 100% offline CLI for 2026 IRS Form 1065 / Schedule K-1
Item L Tax Basis Capital tie-outs ($0.00 variance), § 705 Outside Tax Basis,
strict 4-tier partner loss limitations (§ 704(d) / § 465 / § 469 / § 461(l)),
and per-partner K-1 Box 1, 2, 4a/4b/4c, 12, 14A, Item K/L & Box 20 Code Z/AJ summaries.

USAGE:
  partnership-k1-basis <command> <partnership-json> [options]

COMMANDS:
  basis         Compute Schedule K-1 Item L Tax Basis Capital Account rollforward ($0.00 tie-out)
                and § 705 Outside Tax Basis (Item K debt share & § 731(a) excess distribution gain)
  loss-limits   Evaluate strict 4-tier IRS loss waterfall: Tier 1 § 704(d) Basis -> Tier 2 § 465
                At-Risk (Form 6198) -> Tier 3 § 469 Passive (Form 8582) -> Tier 4 § 461(l) EBL
                (Form 461: $256K Single / $512K MFJ for 2026 vs $313K/$626K for 2025) + 80% NOL
  k1            Output per-partner Schedule K-1 summary (Boxes 1, 2, 4a/4b/4c, 12, 14A, Item K,
                Item L, Box 20 Code Z QBI & Box 20 Code AJ)

BASIS OPTIONS:
  <partnership-json>            Path to partnership JSON file
  --format <markdown|json|csv>  Output format (default: "markdown")

LOSS-LIMITS OPTIONS:
  <partnership-json>            Path to partnership JSON file
  --year <2026|2025>            Tax year for § 461(l) EBL thresholds (default: 2026)
  --format <markdown|json>      Output format (default: "markdown")

K1 OPTIONS:
  <partnership-json>            Path to partnership JSON file
  --format <markdown|json|csv>  Output format (default: "markdown")

COMMON OPTIONS:
  -o, --output <path>           Write output to file instead of stdout
  -h, --help                    Show help
  -v, --version                 Show version

EXAMPLES:
  partnership-k1-basis basis samples/partnership_2026.json
  partnership-k1-basis basis samples/partnership_2026.json --format csv -o out/basis.csv
  partnership-k1-basis loss-limits samples/partnership_2026.json --year 2026
  partnership-k1-basis loss-limits samples/partnership_2026.json --year 2025 --format json
  partnership-k1-basis k1 samples/partnership_2026.json --format markdown`);
}

function parseFlags(argv) {
  const flags = {};
  const positionals = [];

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '-h' || token === '--help') {
      flags.help = true;
    } else if (token === '-v' || token === '--version') {
      flags.version = true;
    } else if (token === '-o' || token === '--output') {
      flags.output = argv[++i];
    } else if (token.startsWith('--')) {
      const eqIdx = token.indexOf('=');
      if (eqIdx !== -1) {
        flags[token.slice(2, eqIdx)] = token.slice(eqIdx + 1);
      } else {
        const key = token.slice(2);
        const next = argv[i + 1];
        if (next === undefined || next.startsWith('-')) {
          flags[key] = true;
        } else {
          flags[key] = next;
          i += 1;
        }
      }
    } else {
      positionals.push(token);
    }
  }
  return { flags, positionals };
}

function writeOut(content, outputPath) {
  if (outputPath) {
    const resolved = path.resolve(outputPath);
    fs.mkdirSync(path.dirname(resolved), { recursive: true });
    fs.writeFileSync(resolved, content, 'utf8');
  } else {
    process.stdout.write(content);
  }
}

function readJsonInput(inputPath, command) {
  if (!inputPath) {
    throw new Error(
      `Provide a partnership JSON path. Usage: partnership-k1-basis ${command} <partnership-json>`,
    );
  }
  const resolved = path.resolve(inputPath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Input file not found: ${resolved}`);
  }
  return fs.readFileSync(resolved, 'utf8');
}

export function runCli(argv = process.argv.slice(2)) {
  if (argv.length === 0 || argv[0] === '-h' || argv[0] === '--help' || argv[0] === 'help') {
    printHelp();
    return 0;
  }
  if (argv[0] === '-v' || argv[0] === '--version') {
    console.log(VERSION);
    return 0;
  }

  const command = argv[0].toLowerCase();
  const { flags, positionals } = parseFlags(argv.slice(1));
  if (flags.help) {
    printHelp();
    return 0;
  }

  try {
    if (command === 'basis') {
      const format = String(flags.format || 'markdown').toLowerCase();
      if (!['markdown', 'json', 'csv'].includes(format)) {
        throw new RangeError(
          `Invalid --format "${format}". Expected "markdown", "json", or "csv".`,
        );
      }
      const rawJson = readJsonInput(positionals[0] || flags.input, 'basis');
      const result = evaluatePartnership(rawJson);

      let output;
      if (format === 'json') {
        output = `${JSON.stringify(buildBasisJson(result), null, 2)}\n`;
      } else if (format === 'csv') {
        output = formatBasisCsv(result);
      } else {
        output = `${formatBasisMarkdown(result)}\n`;
      }
      writeOut(output, flags.output);
      return 0;
    }

    if (command === 'loss-limits') {
      const format = String(flags.format || 'markdown').toLowerCase();
      if (!['markdown', 'json'].includes(format)) {
        throw new RangeError(
          `Invalid --format "${format}". Expected "markdown" or "json".`,
        );
      }
      const year = flags.year !== undefined ? Number(flags.year) : 2026;
      if (year !== 2026 && year !== 2025) {
        throw new RangeError(`Invalid --year "${flags.year}". Expected 2026 or 2025.`);
      }
      const rawJson = readJsonInput(positionals[0] || flags.input, 'loss-limits');
      const result = evaluatePartnership(rawJson, { year });

      const output =
        format === 'json'
          ? `${JSON.stringify(buildLossLimitsJson(result), null, 2)}\n`
          : `${formatLossLimitsMarkdown(result)}\n`;
      writeOut(output, flags.output);
      return 0;
    }

    if (command === 'k1') {
      const format = String(flags.format || 'markdown').toLowerCase();
      if (!['markdown', 'json', 'csv'].includes(format)) {
        throw new RangeError(
          `Invalid --format "${format}". Expected "markdown", "json", or "csv".`,
        );
      }
      const rawJson = readJsonInput(positionals[0] || flags.input, 'k1');
      const result = evaluatePartnership(rawJson);

      let output;
      if (format === 'json') {
        output = `${JSON.stringify(buildK1Json(result), null, 2)}\n`;
      } else if (format === 'csv') {
        output = formatK1Csv(result);
      } else {
        output = `${formatK1Markdown(result)}\n`;
      }
      writeOut(output, flags.output);
      return 0;
    }

    throw new Error(
      `Unknown command "${command}". Run "partnership-k1-basis --help" for usage.`,
    );
  } catch (err) {
    console.error(`Error: ${err.message}`);
    return 1;
  }
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);
if (isDirectRun) {
  process.exitCode = runCli();
}
