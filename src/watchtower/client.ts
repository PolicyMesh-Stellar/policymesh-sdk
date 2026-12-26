import { Keypair } from "@stellar/stellar-sdk";
import { Mppx, stellar } from "@stellar/mpp/charge/client";

export interface WatchtowerClientConfig {
  baseUrl: string;
  keypair: Keypair;
  mode?: "pull" | "push";
  rpcUrl?: string;
}

export interface WatchtowerDispatchRequest {
  smartAccount: string;
  policyAction: "trigger_duress" | "enforce_spend" | "alert";
  reason?: string;
}

export interface WatchtowerDispatchResponse {
  status: number;
  paymentReceipt: string | null;
  txHash: string | null;
  body: Record<string, unknown>;
}

/**
 * Client for PolicyMesh Watchtower endpoints using `@stellar/mpp` Charge Mode.
 * Automatically negotiates HTTP 402 Payment Required challenges on Stellar Testnet.
 */
export class WatchtowerClient {
  private readonly baseUrl: string;
  private readonly mppx: ReturnType<typeof Mppx.create>;

  constructor(config: WatchtowerClientConfig) {
    this.baseUrl = config.baseUrl.replace(/\/+$/, "");
    this.mppx = Mppx.create({
      polyfill: false,
      methods: [
        stellar.charge({
          keypair: config.keypair,
          mode: config.mode ?? "pull",
          rpcUrl: config.rpcUrl,
        }),
      ],
    });
  }

  async checkHealth(): Promise<Record<string, unknown>> {
    const response = await fetch(`${this.baseUrl}/api/health`);
    return (await response.json()) as Record<string, unknown>;
  }

  async dispatch(
    payload: WatchtowerDispatchRequest,
  ): Promise<WatchtowerDispatchResponse> {
    const response = await this.mppx.fetch(
      `${this.baseUrl}/api/watchtower/dispatch`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      },
    );

    const paymentReceipt = response.headers.get("payment-receipt");
    const body = (await response.json()) as Record<string, unknown>;
    const txHash =
      typeof body.txHash === "string" ? body.txHash : null;

    return {
      status: response.status,
      paymentReceipt,
      txHash,
      body,
    };
  }
}
