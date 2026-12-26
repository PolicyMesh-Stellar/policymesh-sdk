<p align="center">
  <img src="./assets/logo.png" alt="PolicyMesh Logo" width="96" />
</p>

# PolicyMesh SDK & MPP 402 Watchtower

[![TypeScript CI](https://github.com/PolicyMesh-Stellar/policymesh-sdk/actions/workflows/ts-ci.yml/badge.svg)](https://github.com/PolicyMesh-Stellar/policymesh-sdk/actions/workflows/ts-ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

TypeScript ESM SDK, Soroban `HostError` pre-flight simulator, `policymesh sim` CLI, and **MPP 402 Charge Mode Watchtower** server & client (`0.05 XLM` on Stellar Testnet) for [PolicyMesh](https://github.com/PolicyMesh-Stellar/policymesh-contracts) Smart Account policies.

## Modules

- **`PolicyMeshClient`** (`src/client/PolicyMeshClient.ts`): Reads `DuressPolicy` and `AgentSpendCap` state from `https://soroban-testnet.stellar.org` and submits `trigger_duress`, `enforce`, and `enforce_spend`.
- **`PolicySimulator`** (`src/client/simulator.ts`): Submits read-only Soroban RPC simulations and decodes `HostError` / `InvalidAction` / contract error codes (`DuressError::AccountLocked`, `CapError::SpendLimitExceeded`).
- **`WatchtowerServer` & `WatchtowerClient`** (`src/watchtower/`): Express API exposing `GET /api/health` and `POST /api/watchtower/dispatch` gated by `@stellar/mpp` Charge Mode (`0.05 XLM`), returning `Payment-Receipt` + settlement tx hash.
- **`policymesh sim` CLI** (`src/cli/index.ts`): Dry-run policy checks directly against Stellar Testnet.

## Live Stellar Testnet Contracts

| Contract | Testnet Contract ID |
| :--- | :--- |
| **`policy-registry`** | `CA46AUUJQV6XX3X5NPSGXB5W6ZXKAYCLGGQJWCQHXAIB6UMH4KKIRKRP` |
| **`duress-policy`** | `CDERPYJNBZIAGJ6SIKMGHNR74OBNKUN4CUQTSS5UJN74LSFRPJWY4DAW` |
| **`agent-spend-cap`** | `CAP54CZFFZRZU62JGECQQY5EKEYFQLZV23L4QZU2ESM432ZOTLQ5XHYA` |

Full documentation: **[policymesh-stellar.github.io](https://policymesh-stellar.github.io)**  
Live MPP 402 Watchtower (Stellar Testnet): **[https://policymesh-watchtower.onrender.com/api/health](https://policymesh-watchtower.onrender.com/api/health)**

### One-Click Deploy (Watchtower on Render)
[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/PolicyMesh-Stellar/policymesh-sdk)

## Quickstart

```bash
npm install
npm run typecheck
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
  --contract CDERPYJNBZIAGJ6SIKMGHNR74OBNKUN4CUQTSS5UJN74LSFRPJWY4DAW \
  --account <SMART_ACCOUNT_ADDRESS>
```

## Ecosystem Repositories
- **Contracts:** [`PolicyMesh-Stellar/policymesh-contracts`](https://github.com/PolicyMesh-Stellar/policymesh-contracts)
- **TypeScript SDK & MPP 402 Watchtower:** [`PolicyMesh-Stellar/policymesh-sdk`](https://github.com/PolicyMesh-Stellar/policymesh-sdk)
- **Web Studio & Attack Sandbox:** [`PolicyMesh-Stellar/policymesh-studio`](https://github.com/PolicyMesh-Stellar/policymesh-studio)

## Maintainers

| Maintainer | GitHub | Contact |
| :--- | :--- | :--- |
| **PolicyMesh Core** | [@techAlhaji](https://github.com/techAlhaji) | `ademolabuild@gmail.com` |

## Contributing & Security
See [CONTRIBUTING.md](CONTRIBUTING.md) and browse [open issues](https://github.com/PolicyMesh-Stellar/policymesh-sdk/issues) by `area:*` label. This software is **unaudited** — see [SECURITY.md](SECURITY.md).

## Contributors

<a href="https://github.com/PolicyMesh-Stellar/policymesh-sdk/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=PolicyMesh-Stellar/policymesh-sdk" alt="Contributors" />
</a>
