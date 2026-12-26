import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Keypair } from "@stellar/stellar-sdk";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { createWatchtowerApp } from "../src/watchtower/server.js";

describe("MPP 402 Watchtower Server", () => {
  let server: Server;
  let baseUrl: string;
  const recipient = Keypair.random().publicKey();

  beforeAll(async () => {
    const app = createWatchtowerApp({
      recipient,
      secretKey: "test-watchtower-secret-key-32-bytes-minimum",
      priceXlm: "0.05",
      network: "stellar:testnet",
    });

    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const addr = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it("returns 200 OK on GET /api/health with Testnet MPP metadata", async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    expect(res.status).toBe(200);
    const json = (await res.json()) as Record<string, unknown>;
    expect(json.status).toBe("ok");
    expect(json.network).toBe("stellar:testnet");
    expect(json.priceXlm).toBe("0.05");
  });

  it("returns 402 Payment Required with MPP WWW-Authenticate challenge on unpaid POST /api/watchtower/dispatch", async () => {
    const res = await fetch(`${baseUrl}/api/watchtower/dispatch`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        smartAccount: Keypair.random().publicKey(),
        policyAction: "trigger_duress",
        reason: "coercion-detected",
      }),
    });

    expect(res.status).toBe(402);
    const authHeader = res.headers.get("www-authenticate");
    expect(authHeader).toBeTruthy();
    expect(authHeader?.toLowerCase()).toContain("payment");
  });
});
