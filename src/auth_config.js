const config = {
  domain: "login.testnet.fast-auth.com",
  clientId: "np8paqIpMWmNbzT4xAvOOapZBjsOpptl",
  audience: "https://api.testnet.fast-auth.com",
  mpcContractId: "v1.signer-prod.testnet",
  fastAuthContractId: "fast-auth.testnet",
  get appOrigin() {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}${window.location.pathname}`.replace(/\/$/, '');
  }
};

export default config;