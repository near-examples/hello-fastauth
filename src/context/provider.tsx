import { useState, useEffect, type ReactNode } from "react";
import {
  FastAuthClient,
  FastAuthSigner,
} from "@fast-auth/browser-sdk";
import { JavascriptProvider } from "@fast-auth/javascript-provider";
import config from "@/auth_config";
import { JsonRpcProvider, Account } from "near-api-js";
import { FastAuthContext } from "./useFastAuth";
import { createAccount, recoverSignedTx } from "./relayer";

const provider = new JsonRpcProvider({
  url: "https://test.rpc.fastnear.com",
});

const fastAuth = new FastAuthClient(
  new JavascriptProvider({
    domain: config.domain,
    clientId: config.clientId,
    audience: config.audience,
  }),
  {
    networkId: "testnet",
    // @ts-expect-error ignore the incompatibility
    provider: provider,
  },
  {
    mpcContractId: config.mpcContractId,
    fastAuthContractId: config.fastAuthContractId,
  }
);

export function FastAuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [nearAccount, setNearAccount] = useState<Account | undefined>(undefined);
  const [publicKey, setPublicKey] = useState<string | undefined>(undefined);
  const [fastAuthSigner, setFASigner] = useState<FastAuthSigner | undefined>(undefined)
  const [processingTx, setProcessingTx] = useState(false);

  async function updateLoggedIn(fastAuth: FastAuthClient) {

    const faSigner = await fastAuth.getSigner().catch(() => undefined);

    if (!faSigner) {
      setPublicKey(undefined);
      setNearAccount(undefined);
      return;
    }

    const publicKey = await faSigner.getPublicKey();
    const pk = publicKey.toString();

    const accountId = await createAccount(pk, provider);

    const account = new Account(accountId, provider);
    setNearAccount(account);
    setPublicKey(pk);
    setFASigner(faSigner);
  }

  useEffect(() => {
    updateLoggedIn(fastAuth).finally(() => setLoading(false));
  }, []);

  const signIn = async () => {
    if (!fastAuth) return;
    fastAuth.login();
    await updateLoggedIn(fastAuth);
  };

  const signOut = async () => {
    if (!fastAuth) return;
    fastAuth.logout();
    await updateLoggedIn(fastAuth);
  };

  useEffect(() => {
    if (!fastAuthSigner) return;
    // check if there was a signature pending to be sent to the chain

    const check = async () => {
      const signatureRequest = await fastAuthSigner.getSignatureRequest();
      if (signatureRequest.signPayload) {
        setProcessingTx(true);
        const action = await fastAuthSigner.createSignAction(signatureRequest);

        const signedTransaction = await recoverSignedTx(
          action,
          signatureRequest.signPayload,
          provider,
        );
        await provider.sendTransaction(signedTransaction);
        setProcessingTx(false);
      }
    }

    check();
  }, [fastAuthSigner]);


  return (
    <FastAuthContext.Provider
      value={{
        loading,
        processingTx,
        nearAccount,
        fastAuthSigner,
        provider,
        publicKey,
        signIn,
        signOut,
      }}
    >
      {children}
    </FastAuthContext.Provider>
  );
}

