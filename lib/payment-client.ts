import {
  DEFAULT_PAYMENT_PROVIDER_METADATA,
  type PaymentProviderMetadata,
} from "@/lib/payment-gateway";

const PAYMENT_BACKEND_URL = (process.env.NEXT_PUBLIC_PAYMENT_BACKEND_URL || "http://localhost:5000").replace(/\/+$/, "");

export type CreatePaymentResponse = {
  success: boolean;
  status?: string;
  provider?: string;
  message?: string;
  redirect_url?: string | null;
  transaction_id?: string | null;
  data?: Record<string, unknown>;
  [key: string]: unknown;
};

export function getPaymentBackendUrl(): string {
  return PAYMENT_BACKEND_URL;
}

export async function fetchPaymentProviderMetadata(countryCode: string): Promise<PaymentProviderMetadata> {
  try {
    const params = new URLSearchParams({ country: countryCode || "US" });
    const response = await fetch(`${PAYMENT_BACKEND_URL}/api/payment/providers?${params.toString()}`);
    if (!response.ok) return DEFAULT_PAYMENT_PROVIDER_METADATA;
    const payload = await response.json();
    if (!payload?.success) return DEFAULT_PAYMENT_PROVIDER_METADATA;
    return {
      ...DEFAULT_PAYMENT_PROVIDER_METADATA,
      ...payload,
    };
  } catch {
    return DEFAULT_PAYMENT_PROVIDER_METADATA;
  }
}

export async function createPaymentRequest(payload: Record<string, unknown>): Promise<CreatePaymentResponse> {
  const response = await fetch(`${PAYMENT_BACKEND_URL}/api/payment/create`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  let responseJson: CreatePaymentResponse = { success: false, message: "Unknown payment error" };
  try {
    responseJson = await response.json();
  } catch {
    // ignore json parse errors
  }

  if (!response.ok || responseJson.success === false) {
    const err = new Error(String(responseJson.message || `Payment failed with status ${response.status}`));
    (err as Error & { payload?: CreatePaymentResponse }).payload = responseJson;
    throw err;
  }

  return responseJson;
}
