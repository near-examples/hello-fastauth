
import { Account, Provider, KeyPairSigner, KeyPair, KeyType, Transaction, Signature, SignedTransaction, Action, FinalExecutionOutcome, getTransactionLastResult } from 'near-api-js';
import { NEAR } from 'near-api-js/tokens';

import { createHash } from "crypto";
import config from "@/auth_config";
import { FastAuthSignature } from "@fast-auth/browser-sdk";

const RELAYER_PRIVATE_KEY = "ed25519:5txww6eaySfKnDTXDRK7H425qpiTyk4biE6rPeC6qwdzYDv5Xw5S258yWXdafgdfwdEBcW3SvfKJ9L5BNVMnitmJ"; // Replace with your private key
const RELAYER_ACCOUNT_ID = "bosisthenear.testnet"; // Replace with your account ID
const signer = new KeyPairSigner(KeyPair.fromString(RELAYER_PRIVATE_KEY))

export async function createAccount(publicKey: string, provider: Provider): Promise<string> {
  // Remove if fastauth ever migrates to ed25519 keys
  // hash the public key into 32 hex bytes and use that as the account name
  const hash = createHash("sha256").update(publicKey).digest("hex");
  const accountId = `fa-${hash.slice(0, 32)}.testnet`;

  try {
    await provider.viewAccount({ accountId })
  } catch {
    // TODO: Use a real relayer service
    const relayer = new Account(RELAYER_ACCOUNT_ID, provider, signer);
    await relayer.createAccount({ newAccountId: accountId, publicKey, nearToTransfer: NEAR.toUnits('0.01') });
  }
  return accountId;
}

export async function recoverSignedTx(action: Action, signPayload: Uint8Array, provider: Provider): Promise<SignedTransaction> {
  const relayer = new Account(RELAYER_ACCOUNT_ID, provider, signer);

  const outcome: FinalExecutionOutcome =
    await relayer.signAndSendTransaction({
      receiverId: config.fastAuthContractId,
      actions: [action],
    });

  if (
    typeof outcome.status !== "object" ||
    !("SuccessValue" in outcome.status) ||
    typeof outcome.status.SuccessValue !== "string"
  ) throw new Error(`Transaction wasn't signed by MPC`);

  const transaction = Transaction.decode(signPayload);

  const signature = FastAuthSignature.fromBase64(
    outcome.status.SuccessValue,
  );

  return new SignedTransaction({
    transaction,
    signature: new Signature({
      keyType: KeyType.ED25519,
      data: signature.recover("ed25519"),
    }),
  });
}
