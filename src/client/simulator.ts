import {
  Account,
  Address,
  BASE_FEE,
  Contract,
  Networks,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  xdr,
} from "@stellar/stellar-sdk";
import {
  DEFAULT_NETWORK_PASSPHRASE,
  DEFAULT_TESTNET_RPC_URL,
  ZERO_SEQUENCE_ACCOUNT,
} from "./PolicyMeshClient.js";

export type PolicyKind = "duress" | "spend-cap" | "registry";

export interface SimulationOutcome {
  allowed: boolean;
  errorCode?: string;
  rawError?: string;
}

const DURESS_ERROR_MAP: Record<number, string> = {
  1: "DuressError::NotInstalled",
  2: "DuressError::AccountLocked",
  3: "DuressError::AccountNotLocked",
  4: "DuressError::InvalidRecoveryDelay",
  5: "DuressError::RecoveryNotRequested",
  6: "DuressError::RecoveryDelayNotElapsed",
  7: "DuressError::Overflow",
};

const SPEND_CAP_ERROR_MAP: Record<number, string> = {
  1: "CapError::NotInstalled",
  2: "CapError::InvalidConfig",
  3: "CapError::InvalidAmount",
  4: "CapError::SpendLimitExceeded",
  5: "CapError::Overflow",
};

const REGISTRY_ERROR_MAP: Record<number, string> = {
  1: "RegistryError::AlreadyInitialized",
  2: "RegistryError::NotInitialized",
  3: "RegistryError::PolicyNotFound",
  4: "RegistryError::InvalidVersion",
};

/**
 * Parses a Soroban RPC simulation error string into a normalized PolicyMesh error code.
 */
export function parseSorobanError(
  rawError: string,
  policyKind?: PolicyKind,
): { errorCode: string; contractCode?: number } {
  const contractMatch = rawError.match(/Error\(Contract,\s*#(\d+)\)/i);
  if (contractMatch) {
    const code = Number(contractMatch[1]);
    if (policyKind === "duress" && DURESS_ERROR_MAP[code]) {
      return { errorCode: DURESS_ERROR_MAP[code], contractCode: code };
    }
    if (policyKind === "spend-cap" && SPEND_CAP_ERROR_MAP[code]) {
      return { errorCode: SPEND_CAP_ERROR_MAP[code], contractCode: code };
    }
    if (policyKind === "registry" && REGISTRY_ERROR_MAP[code]) {
      return { errorCode: REGISTRY_ERROR_MAP[code], contractCode: code };
    }
    return { errorCode: `ContractError(#${code})`, contractCode: code };
  }

  const invalidActionMatch = rawError.match(/Error\((\w+),\s*(\w+)\)/);
  if (invalidActionMatch) {
    return {
      errorCode: `HostError(${invalidActionMatch[1]}::${invalidActionMatch[2]})`,
    };
  }

  if (/InvalidAction/i.test(rawError)) {
    return { errorCode: "HostError::InvalidAction" };
  }

  if (/HostError/i.test(rawError)) {
    return { errorCode: "HostError" };
  }

  return { errorCode: "SimulationError" };
}

export interface SimulateRpcLike {
  simulateTransaction(
    tx: ReturnType<TransactionBuilder["build"]>,
  ): Promise<rpc.Api.SimulateTransactionResponse>;
}

export class PolicySimulator {
  private readonly server: SimulateRpcLike;
  private readonly networkPassphrase: string;

  constructor(options?: {
    rpcUrl?: string;
    networkPassphrase?: string;
    server?: SimulateRpcLike;
  }) {
    this.networkPassphrase =
      options?.networkPassphrase ?? DEFAULT_NETWORK_PASSPHRASE;
    this.server =
      options?.server ??
      new rpc.Server(options?.rpcUrl ?? DEFAULT_TESTNET_RPC_URL);
  }

  /**
   * Simulates a read-only Soroban contract call and classifies HostError / Contract errors.
   */
  async simulateCall(params: {
    contractId: string;
    method: string;
    args: xdr.ScVal[];
    policyKind?: PolicyKind;
    sourcePublicKey?: string;
  }): Promise<SimulationOutcome> {
    const contract = new Contract(params.contractId);
    const source = new Account(
      params.sourcePublicKey ?? ZERO_SEQUENCE_ACCOUNT,
      "0",
    );
    const tx = new TransactionBuilder(source, {
      fee: BASE_FEE,
      networkPassphrase: this.networkPassphrase,
    })
      .addOperation(contract.call(params.method, ...params.args))
      .setTimeout(30)
      .build();

    const response = await this.server.simulateTransaction(tx);
    if (rpc.Api.isSimulationError(response)) {
      const parsed = parseSorobanError(response.error, params.policyKind);
      return {
        allowed: false,
        errorCode: parsed.errorCode,
        rawError: response.error,
      };
    }

    return { allowed: true };
  }

  async simulateDuressEnforce(
    contractId: string,
    smartAccount: string,
  ): Promise<SimulationOutcome> {
    return this.simulateCall({
      contractId,
      method: "enforce",
      args: [new Address(smartAccount).toScVal()],
      policyKind: "duress",
    });
  }

  async simulateSpendCapEnforce(
    contractId: string,
    smartAccount: string,
    amountStroops: bigint,
  ): Promise<SimulationOutcome> {
    return this.simulateCall({
      contractId,
      method: "enforce_spend",
      args: [
        new Address(smartAccount).toScVal(),
        nativeToScVal(amountStroops, { type: "i128" }),
      ],
      policyKind: "spend-cap",
    });
  }
}

export { Networks };
