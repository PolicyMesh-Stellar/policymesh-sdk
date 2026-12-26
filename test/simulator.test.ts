import { describe, expect, it } from "vitest";
import { Keypair, rpc } from "@stellar/stellar-sdk";
import {
  PolicySimulator,
  parseSorobanError,
  type SimulateRpcLike,
} from "../src/client/simulator.js";

const SAMPLE_CONTRACT_ID =
  "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4";
const SAMPLE_ACCOUNT = Keypair.random().publicKey();

describe("parseSorobanError", () => {
  it("maps DuressError contract error codes", () => {
    const parsed = parseSorobanError(
      "HostError: Error(Contract, #2)\nEvent log (newest first): ...",
      "duress",
    );
    expect(parsed).toEqual({
      errorCode: "DuressError::AccountLocked",
      contractCode: 2,
    });
  });

  it("maps AgentSpendCap contract error codes", () => {
    const parsed = parseSorobanError(
      "HostError: Error(Contract, #4)",
      "spend-cap",
    );
    expect(parsed).toEqual({
      errorCode: "CapError::SpendLimitExceeded",
      contractCode: 4,
    });
  });

  it("maps generic Soroban HostError InvalidAction", () => {
    const parsed = parseSorobanError("HostError: Error(Auth, InvalidAction)");
    expect(parsed.errorCode).toBe("HostError(Auth::InvalidAction)");
  });
});

describe("PolicySimulator", () => {
  it("returns allowed=true when Soroban simulation succeeds", async () => {
    const mockServer: SimulateRpcLike = {
      async simulateTransaction() {
        return {
          id: "sim-ok",
          latestLedger: 123456,
          events: [],
          minResourceFee: "100",
          result: { auth: [] },
        } as unknown as rpc.Api.SimulateTransactionResponse;
      },
    };

    const simulator = new PolicySimulator({ server: mockServer });
    const outcome = await simulator.simulateDuressEnforce(
      SAMPLE_CONTRACT_ID,
      SAMPLE_ACCOUNT,
    );
    expect(outcome).toEqual({ allowed: true });
  });

  it("returns allowed=false and DuressError::AccountLocked on locked simulation", async () => {
    const mockServer: SimulateRpcLike = {
      async simulateTransaction() {
        return {
          id: "sim-locked",
          latestLedger: 123456,
          events: [],
          error: "HostError: Error(Contract, #2)",
        } as unknown as rpc.Api.SimulateTransactionResponse;
      },
    };

    const simulator = new PolicySimulator({ server: mockServer });
    const outcome = await simulator.simulateDuressEnforce(
      SAMPLE_CONTRACT_ID,
      SAMPLE_ACCOUNT,
    );
    expect(outcome.allowed).toBe(false);
    expect(outcome.errorCode).toBe("DuressError::AccountLocked");
    expect(outcome.rawError).toContain("Error(Contract, #2)");
  });

  it("returns allowed=false and CapError::SpendLimitExceeded on overspend simulation", async () => {
    const mockServer: SimulateRpcLike = {
      async simulateTransaction() {
        return {
          id: "sim-overspend",
          latestLedger: 123456,
          events: [],
          error: "HostError: Error(Contract, #4)",
        } as unknown as rpc.Api.SimulateTransactionResponse;
      },
    };

    const simulator = new PolicySimulator({ server: mockServer });
    const outcome = await simulator.simulateSpendCapEnforce(
      SAMPLE_CONTRACT_ID,
      SAMPLE_ACCOUNT,
      500_000_000n,
    );
    expect(outcome.allowed).toBe(false);
    expect(outcome.errorCode).toBe("CapError::SpendLimitExceeded");
  });
});
