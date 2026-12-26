import {
  Account,
  Address,
  BASE_FEE,
  Contract,
  Keypair,
  Networks,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";

export const DEFAULT_TESTNET_RPC_URL = "https://soroban-testnet.stellar.org";
export const DEFAULT_NETWORK_PASSPHRASE = Networks.TESTNET;
export const ZERO_SEQUENCE_ACCOUNT =
  "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";

export interface PolicyMeshClientConfig {
  rpcUrl?: string;
  networkPassphrase?: string;
  duressContractId?: string;
  spendCapContractId?: string;
  registryContractId?: string;
}

export interface LockRecord {
  locked: boolean;
  lockedAtLedger: number;
  unlockRequestedAt: number;
}

export interface UsageRecord {
  windowStart: number;
  spent: bigint;
}

export interface SubmissionResult {
  hash: string;
  status: string;
  ledger?: number;
}

export class PolicyMeshClient {
  public readonly server: rpc.Server;
  public readonly rpcUrl: string;
  public readonly networkPassphrase: string;
  public readonly duressContractId?: string;
  public readonly spendCapContractId?: string;
  public readonly registryContractId?: string;

  constructor(config: PolicyMeshClientConfig = {}) {
    this.rpcUrl = config.rpcUrl ?? DEFAULT_TESTNET_RPC_URL;
    this.networkPassphrase =
      config.networkPassphrase ?? DEFAULT_NETWORK_PASSPHRASE;
    this.duressContractId = config.duressContractId;
    this.spendCapContractId = config.spendCapContractId;
    this.registryContractId = config.registryContractId;
    this.server = new rpc.Server(this.rpcUrl);
  }

  /**
   * Reads the current DuressPolicy LockRecord for a smart account via read-only simulation.
   */
  async getDuressStatus(
    smartAccount: string,
    contractId = this.duressContractId,
  ): Promise<LockRecord | null> {
    if (!contractId) {
      throw new Error("duressContractId is required to query duress status");
    }
    const contract = new Contract(contractId);
    const tx = new TransactionBuilder(new Account(ZERO_SEQUENCE_ACCOUNT, "0"), {
      fee: BASE_FEE,
      networkPassphrase: this.networkPassphrase,
    })
      .addOperation(
        contract.call("get_status", new Address(smartAccount).toScVal()),
      )
      .setTimeout(30)
      .build();

    const sim = await this.server.simulateTransaction(tx);
    if (rpc.Api.isSimulationError(sim) || !sim.result?.retval) {
      return null;
    }

    const raw = scValToNative(sim.result.retval) as Record<string, unknown>;
    return {
      locked: Boolean(raw.locked),
      lockedAtLedger: Number(raw.locked_at_ledger ?? 0),
      unlockRequestedAt: Number(raw.unlock_requested_at ?? 0),
    };
  }

  /**
   * Reads the current AgentSpendCap Usage record for a smart account via read-only simulation.
   */
  async getSpendUsage(
    smartAccount: string,
    contractId = this.spendCapContractId,
  ): Promise<UsageRecord | null> {
    if (!contractId) {
      throw new Error("spendCapContractId is required to query spend usage");
    }
    const contract = new Contract(contractId);
    const tx = new TransactionBuilder(new Account(ZERO_SEQUENCE_ACCOUNT, "0"), {
      fee: BASE_FEE,
      networkPassphrase: this.networkPassphrase,
    })
      .addOperation(
        contract.call("get_usage", new Address(smartAccount).toScVal()),
      )
      .setTimeout(30)
      .build();

    const sim = await this.server.simulateTransaction(tx);
    if (rpc.Api.isSimulationError(sim) || !sim.result?.retval) {
      return null;
    }

    const raw = scValToNative(sim.result.retval) as Record<string, unknown>;
    return {
      windowStart: Number(raw.window_start ?? 0),
      spent: BigInt(String(raw.spent ?? 0)),
    };
  }

  /**
   * Builds an unsigned Soroban contract invocation transaction for any PolicyMesh method.
   */
  buildPolicyCallTransaction(params: {
    sourceAccount: Account;
    contractId: string;
    method: string;
    args: xdr.ScVal[];
  }) {
    const contract = new Contract(params.contractId);
    return new TransactionBuilder(params.sourceAccount, {
      fee: BASE_FEE,
      networkPassphrase: this.networkPassphrase,
    })
      .addOperation(contract.call(params.method, ...params.args))
      .setTimeout(30)
      .build();
  }

  /**
   * Submits `trigger_duress(smart_account)` on Testnet signed by the provided keypair.
   */
  async triggerDuress(
    signer: Keypair,
    smartAccount: string,
    contractId = this.duressContractId,
  ): Promise<SubmissionResult> {
    if (!contractId) {
      throw new Error("duressContractId is required to trigger duress");
    }
    return this.invokeAndSubmit(signer, contractId, "trigger_duress", [
      new Address(smartAccount).toScVal(),
    ]);
  }

  /**
   * Submits `enforce(smart_account)` on DuressPolicy.
   */
  async enforce(
    signer: Keypair,
    smartAccount: string,
    contractId = this.duressContractId,
  ): Promise<SubmissionResult> {
    if (!contractId) {
      throw new Error("duressContractId is required to call enforce");
    }
    return this.invokeAndSubmit(signer, contractId, "enforce", [
      new Address(smartAccount).toScVal(),
    ]);
  }

  /**
   * Submits `enforce_spend(smart_account, amount)` on AgentSpendCap (amount in stroops).
   */
  async enforceSpend(
    signer: Keypair,
    smartAccount: string,
    amountStroops: bigint,
    contractId = this.spendCapContractId,
  ): Promise<SubmissionResult> {
    if (!contractId) {
      throw new Error("spendCapContractId is required to call enforceSpend");
    }
    return this.invokeAndSubmit(signer, contractId, "enforce_spend", [
      new Address(smartAccount).toScVal(),
      nativeToScVal(amountStroops, { type: "i128" }),
    ]);
  }

  private async invokeAndSubmit(
    signer: Keypair,
    contractId: string,
    method: string,
    args: xdr.ScVal[],
  ): Promise<SubmissionResult> {
    const sourceAccount = await this.server.getAccount(signer.publicKey());
    const tx = this.buildPolicyCallTransaction({
      sourceAccount,
      contractId,
      method,
      args,
    });

    const prepared = await this.server.prepareTransaction(tx);
    prepared.sign(signer);

    const sent = await this.server.sendTransaction(prepared);
    if (sent.status === "ERROR") {
      throw new Error(
        `Soroban sendTransaction failed: ${JSON.stringify(sent.errorResult ?? sent)}`,
      );
    }

    const finalResp = await this.server.pollTransaction(sent.hash);
    return {
      hash: sent.hash,
      status: finalResp.status,
      ledger: "ledger" in finalResp ? finalResp.ledger : undefined,
    };
  }
}
