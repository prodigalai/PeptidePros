export type PaymentProvider = "pay_agency" | "bucksbus";
export type BucksBusMode = "crypto" | "fiat";

export type BucksBusAssetOption = {
  id: string;
  symbol: string;
  network: string;
  label: string;
};

export type BucksBusFiatProviderOption = {
  id: string;
  label: string;
  regions: string[];
};

export const DEFAULT_BUCKSBUS_ASSETS: BucksBusAssetOption[] = [
  { id: "USDT.ERC20", symbol: "USDT", network: "Ethereum", label: "Tether (USDT.ERC20)" },
  { id: "USDC.ERC20", symbol: "USDC", network: "Ethereum", label: "USD Coin (USDC.ERC20)" },
];

export const DEFAULT_BUCKSBUS_FIAT_PROVIDERS: BucksBusFiatProviderOption[] = [
  { id: "banxa", label: "Banxa", regions: ["US", "GLOBAL"] },
  { id: "topper", label: "Topper", regions: ["US", "GLOBAL"] },
  { id: "moonpay", label: "Moonpay", regions: ["US", "GLOBAL"] },
  { id: "revolut", label: "Revolut", regions: ["EU"] },
  { id: "unlimit", label: "Unlimit", regions: ["EU"] },
  { id: "mercuryo", label: "Mercuryo", regions: ["EU", "GLOBAL"] },
  { id: "simplex", label: "Simplex", regions: ["GLOBAL"] },
  { id: "switchere", label: "Switchere", regions: ["GLOBAL"] },
  { id: "stripe", label: "Stripe", regions: ["GLOBAL"] },
  { id: "transak", label: "Transak", regions: ["US", "EU", "GLOBAL"] },
  { id: "wert", label: "Wert", regions: ["US", "EU", "GLOBAL"] },
];

export const DEFAULT_BUCKSBUS_MODES: BucksBusMode[] = ["fiat", "crypto"];
export const DEFAULT_BUCKSBUS_MODE: BucksBusMode = "fiat";
export const DEFAULT_BUCKSBUS_ASSET_ID = DEFAULT_BUCKSBUS_ASSETS[0].id;

const US_PROVIDER_PREF = ["banxa", "topper", "moonpay"];
const EU_PROVIDER_PREF = ["revolut", "unlimit"];
const EU_COUNTRIES = new Set([
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE",
  "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE",
]);

export function getCountryRegion(countryCode: string): "US" | "EU" | "GLOBAL" {
  const code = countryCode.toUpperCase();
  if (code === "US") return "US";
  if (EU_COUNTRIES.has(code)) return "EU";
  return "GLOBAL";
}

export function orderFiatProvidersByCountry(
  providers: BucksBusFiatProviderOption[],
  countryCode: string
): BucksBusFiatProviderOption[] {
  const region = getCountryRegion(countryCode);
  const ids = providers.map((provider) => provider.id);
  const preferred = region === "US" ? US_PROVIDER_PREF : region === "EU" ? EU_PROVIDER_PREF : [];
  const orderedIds = [...preferred.filter((id) => ids.includes(id)), ...ids.filter((id) => !preferred.includes(id))];
  return orderedIds
    .map((id) => providers.find((provider) => provider.id === id))
    .filter((provider): provider is BucksBusFiatProviderOption => Boolean(provider));
}

export function getDefaultFiatProviderByCountry(
  providers: BucksBusFiatProviderOption[],
  countryCode: string
): string {
  const ordered = orderFiatProvidersByCountry(providers, countryCode);
  return ordered[0]?.id || providers[0]?.id || "banxa";
}

export function getStablecoinAssets(assets: BucksBusAssetOption[]): BucksBusAssetOption[] {
  const stable = assets.filter((asset) => {
    const symbol = asset.symbol.toUpperCase();
    return symbol === "USDT" || symbol === "USDC";
  });
  return stable.length > 0 ? stable : assets;
}

export type PaymentProviderMetadata = {
  available_providers: PaymentProvider[];
  default_provider: PaymentProvider;
  bucksbus_modes: BucksBusMode[];
  default_bucksbus_mode: BucksBusMode;
  bucksbus_assets: BucksBusAssetOption[];
  default_bucksbus_asset_id: string;
  bucksbus_fiat_providers: BucksBusFiatProviderOption[];
  default_bucksbus_fiat_provider: string;
  bucksbus_enabled: boolean;
};

export const DEFAULT_PAYMENT_PROVIDER_METADATA: PaymentProviderMetadata = {
  available_providers: ["pay_agency"],
  default_provider: "pay_agency",
  bucksbus_modes: DEFAULT_BUCKSBUS_MODES,
  default_bucksbus_mode: DEFAULT_BUCKSBUS_MODE,
  bucksbus_assets: DEFAULT_BUCKSBUS_ASSETS,
  default_bucksbus_asset_id: DEFAULT_BUCKSBUS_ASSET_ID,
  bucksbus_fiat_providers: DEFAULT_BUCKSBUS_FIAT_PROVIDERS,
  default_bucksbus_fiat_provider: "banxa",
  bucksbus_enabled: false,
};
