#!/usr/bin/env node
import {
  DEFAULT_TESTNET_RPC_URL,
} from "../client/PolicyMeshClient.js";
import { PolicySimulator } from "../client/simulator.js";

function parseArgs(argv: string[]): Record<string, string> {
  const parsed: Record<string, string> = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith("--")) {
      const key = arg.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith("--")) {
        parsed[key] = next;
        i += 1;
      } else {
        parsed[key] = "true";
      }
    }
  }
  return parsed;
}

function printUsage(): void {
  console.log(`PolicyMesh CLI

Usage:
  policymesh sim --policy <duress|spend-cap> --contract <CONTRACT_ID> --account <ACCOUNT_ADDRESS> [--amount <STROOPS>] [--rpc <RPC_URL>]

Options:
  --policy     Policy type: "duress" or "spend-cap"
  --contract   Soroban contract ID (C...)
  --account    Smart account address (G... or C...)
  --amount     Spend amount in stroops (required for --policy spend-cap)
  --rpc        Soroban RPC URL (default: ${DEFAULT_TESTNET_RPC_URL})
`);
}

async function main(): Promise<void> {
  const [command, ...rest] = process.argv.slice(2);

  if (!command || command === "--help" || command === "-h") {
    printUsage();
    process.exit(0);
  }

  if (command !== "sim") {
    console.error(`Unknown command: ${command}`);
    printUsage();
    process.exit(1);
  }

  const args = parseArgs(rest);
  const policy = args.policy;
  const contractId = args.contract;
  const account = args.account;
  const rpcUrl = args.rpc ?? DEFAULT_TESTNET_RPC_URL;

  if (!policy || !contractId || !account) {
    console.error("Missing required flags: --policy, --contract, --account");
    printUsage();
    process.exit(1);
  }

  const simulator = new PolicySimulator({ rpcUrl });
  let result;

  if (policy === "duress") {
    result = await simulator.simulateDuressEnforce(contractId, account);
  } else if (policy === "spend-cap") {
    if (!args.amount) {
      console.error("--amount <stroops> is required when --policy spend-cap");
      process.exit(1);
    }
    result = await simulator.simulateSpendCapEnforce(
      contractId,
      account,
      BigInt(args.amount),
    );
  } else {
    console.error(`Unsupported policy: ${policy}. Expected "duress" or "spend-cap".`);
    process.exit(1);
  }

  console.log(JSON.stringify({ rpcUrl, policy, contractId, account, ...result }, null, 2));
  process.exit(result.allowed ? 0 : 2);
}

main().catch((err) => {
  console.error("policymesh sim failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
