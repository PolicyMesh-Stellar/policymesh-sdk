import cors from "cors";
import dotenv from "dotenv";
import express, { type Express, type Request, type Response } from "express";
import { XLM_SAC_TESTNET } from "@stellar/mpp";
import { Mppx, Store, stellar } from "@stellar/mpp/charge/server";
import { pathToFileURL } from "node:url";

dotenv.config();

export const DEFAULT_WATCHTOWER_PRICE_XLM = "0.05";

export interface WatchtowerServerConfig {
  recipient: string;
  secretKey: string;
  priceXlm?: string;
  currency?: string;
  network?: "stellar:testnet" | "stellar:pubnet";
  rpcUrl?: string;
  port?: number;
}

export interface WatchtowerDispatchPayload {
  smartAccount?: string;
  policyAction?: string;
  reason?: string;
}

function toWebRequest(req: Request, baseUrl: string): globalThis.Request {
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (value == null) continue;
    if (Array.isArray(value)) {
      for (const entry of value) {
        headers.append(key, entry);
      }
    } else {
      headers.set(key, value);
    }
  }

  const method = req.method.toUpperCase();
  const hasBody = method !== "GET" && method !== "HEAD";
  const body =
    hasBody && req.body != null && Object.keys(req.body).length > 0
      ? JSON.stringify(req.body)
      : undefined;

  return new globalThis.Request(`${baseUrl}${req.originalUrl}`, {
    method,
    headers,
    body,
  });
}

/**
 * Creates an Express app exposing `/api/health` and the MPP 402 Charge-gated
 * `/api/watchtower/dispatch` endpoint (0.05 XLM on Stellar Testnet by default).
 */
export function createWatchtowerApp(config: WatchtowerServerConfig): Express {
  const priceXlm = config.priceXlm ?? DEFAULT_WATCHTOWER_PRICE_XLM;
  const currency = config.currency ?? XLM_SAC_TESTNET;
  const network = config.network ?? "stellar:testnet";

  const mppx = Mppx.create({
    secretKey: config.secretKey,
    methods: [
      stellar.charge({
        recipient: config.recipient,
        currency,
        network,
        rpcUrl: config.rpcUrl,
        store: Store.memory(),
      }),
    ],
  });

  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({
      status: "ok",
      service: "policymesh-watchtower",
      network,
      currency,
      priceXlm,
    });
  });

  app.post("/api/watchtower/dispatch", async (req: Request, res: Response) => {
    try {
      const host = req.headers.host ?? `localhost:${config.port ?? 3001}`;
      const webReq = toWebRequest(req, `http://${host}`);

      const result = await mppx.charge({
        amount: priceXlm,
        description: "PolicyMesh Watchtower emergency dispatch",
      })(webReq);

      if (result.status === 402) {
        result.challenge.headers.forEach((value, key) => {
          res.setHeader(key, value);
        });
        const challengeBody = await result.challenge.text();
        res.status(402).send(challengeBody);
        return;
      }

      const payload = (req.body ?? {}) as WatchtowerDispatchPayload;
      const bodyJson = {
        dispatched: true,
        network,
        priceXlm,
        smartAccount: payload.smartAccount ?? "unspecified",
        policyAction: payload.policyAction ?? "trigger_duress",
        reason: payload.reason ?? "watchtower-alert",
        timestamp: new Date().toISOString(),
      };

      const receiptResponse = result.withReceipt(
        globalThis.Response.json(bodyJson),
      );
      const paymentReceipt = receiptResponse.headers.get("payment-receipt");
      let txHash: string | null = null;
      if (paymentReceipt) {
        try {
          const decoded = JSON.parse(
            Buffer.from(paymentReceipt, "base64url").toString("utf-8"),
          ) as { reference?: string };
          txHash = decoded.reference ?? null;
        } catch {
          txHash = null;
        }
      }

      receiptResponse.headers.forEach((value, key) => {
        res.setHeader(key, value);
      });
      res.status(receiptResponse.status).json({
        ...bodyJson,
        txHash,
        paymentReceipt,
      });
    } catch (error) {
      res.status(500).json({
        error: "Watchtower dispatch failed",
        details: error instanceof Error ? error.message : String(error),
      });
    }
  });

  return app;
}

const isMainModule =
  process.argv[1] != null &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  const recipient = process.env.STELLAR_RECIPIENT;
  const secretKey = process.env.MPP_SECRET_KEY;
  const port = Number(process.env.WATCHTOWER_PORT ?? 3001);

  if (!recipient || !secretKey) {
    console.error(
      "Missing required environment variables: STELLAR_RECIPIENT and MPP_SECRET_KEY",
    );
    process.exit(1);
  }

  const app = createWatchtowerApp({
    recipient,
    secretKey,
    priceXlm: process.env.WATCHTOWER_PRICE_XLM ?? DEFAULT_WATCHTOWER_PRICE_XLM,
    rpcUrl: process.env.SOROBAN_RPC_URL,
    port,
  });

  app.listen(port, () => {
    console.log(
      `PolicyMesh MPP 402 Watchtower listening on http://localhost:${port}`,
    );
  });
}
