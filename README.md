# PeptidePros Frontend (Next.js)

Frontend checkout app integrated with the payment backend.

Node requirement: `>=20.9.0` (Next.js 16).

## Run Locally
1. Install deps:
```bash
npm install
```
2. Set env:
```bash
NEXT_PUBLIC_PAYMENT_BACKEND_URL=http://localhost:5000
# optional for Next API proxy routes
PAYMENT_BACKEND_URL=http://localhost:5000
```
3. Start dev server:
```bash
npm run dev
```

## Payment Flows
- Existing `pay_agency` card flow remains supported.
- Added `bucksbus` flow with:
  - `fiat` (default mode)
  - `crypto`
- Stable settlement options for BucksBus are restricted to `USDT.ERC20` and `USDC.ERC20`.

## Updated Pages
- `/checkout`
- `/surprise-package`

Both pages pull provider metadata from backend:
- `GET /api/payment/providers?country=<ISO2>`
