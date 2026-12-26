<p align="center">
  <img src="./assets/logo.png" alt="PolicyMesh Logo" width="96" />
</p>

# PolicyMesh SDK & MPP 402 Watchtower

[![TypeScript CI](https://github.com/PolicyMesh-Stellar/policymesh-sdk/actions/workflows/ts-ci.yml/badge.svg)](https://github.com/PolicyMesh-Stellar/policymesh-sdk/actions/workflows/ts-ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

TypeScript SDK, Soroban `HostError` pre-flight simulator, CLI, and **MPP 402 Charge Mode Watchtower** server & client for [PolicyMesh](https://github.com/PolicyMesh-Stellar/policymesh-contracts) Smart Account policies on Stellar.

## Modules

- **`PolicyMeshClient`** (`src/client/PolicyMeshClient.ts`): Reads `DuressPolicy` and `AgentSpendCap` state from `https://soroban-testnet.stellar.org` and submits `trigger_duress`, `enforce`, and `enforce_spend` invocations.
- **`PolicySimulator`** (`src/client/simulator.ts`): Runs read-only Soroban RPC simulations and decodes `HostError` / `InvalidAction` / contract error codes (`DuressError::AccountLocked`, `CapError::SpendLimitExceeded`, etc.).
- **`WatchtowerServer` & `WatchtowerClient`** (`src/watchtower/`): Express API exposing `GET /api/health` and `POST /api/watchtower/dispatch` gated by `@stellar/mpp` Charge Mode (`0.05 XLM` on Stellar Testnet) with automatic `402 Payment Required` negotiation and `Payment-Receipt` settlement tracking.
- **`policymesh sim` CLI** (`src/cli/index.ts`): Dry-run policy checks directly against Stellar Testnet.

## Quickstart

```bash
npm install
npm run build
npm test
```

### Run the MPP 402 Watchtower
```bash
cp .env.example .env
# Set STELLAR_RECIPIENT and MPP_SECRET_KEY in .env
npm run watchtower
```

### Run the Policy Simulator CLI
```bash
node dist/cli/index.js sim \
  --policy duress \
  --contract <DURESS_CONTRACT_ID> \
  --account <SMART_ACCOUNT_ADDRESS>
```

## Ecosystem Repositories
- **Contracts:** [`PolicyMesh-Stellar/policymesh-contracts`](https://github.com/PolicyMesh-Stellar/policymesh-contracts)
- **TypeScript SDK & MPP 402 Watchtower:** [`PolicyMesh-Stellar/policymesh-sdk`](https://github.com/PolicyMesh-Stellar/policymesh-sdk)
- **Web Studio & Attack Sandbox:** [`PolicyMesh-Stellar/policymesh-studio`](https://github.com/PolicyMesh-Stellar/policymesh-studio)

## Security
This software is **unaudited**. Never commit `.env` files or Mainnet secret keys. See [SECURITY.md](SECURITY.md).
