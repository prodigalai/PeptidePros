"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Navigation } from "@/components/navigation"
import { Footer } from "@/components/footer"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useCart } from "@/lib/cart"
import { createPaymentRequest, fetchPaymentProviderMetadata } from "@/lib/payment-client"
import { toast } from "sonner"
import {
  ShieldCheck,
  Truck,
  CreditCard,
  ChevronRight,
  ChevronLeft,
  Lock,
  FlaskConical,
  CheckCircle2
} from "lucide-react"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  DEFAULT_BUCKSBUS_ASSET_ID,
  DEFAULT_BUCKSBUS_FIAT_PROVIDERS,
  DEFAULT_BUCKSBUS_MODE,
  DEFAULT_BUCKSBUS_MODES,
  type BucksBusAssetOption,
  type BucksBusFiatProviderOption,
  type BucksBusMode,
  type PaymentProvider,
  getDefaultFiatProviderByCountry,
  getStablecoinAssets,
  orderFiatProvidersByCountry,
} from "@/lib/payment-gateway"

type CheckoutStep = "details" | "payment" | "review"

export default function CheckoutPage() {
  const router = useRouter()
  const { items, clearCart } = useCart()
  const [step, setStep] = useState<CheckoutStep>("details")
  const [loading, setLoading] = useState(false)
  const [availableProviders, setAvailableProviders] = useState<PaymentProvider[]>(["pay_agency"])
  const [bucksBusModes, setBucksBusModes] = useState<BucksBusMode[]>(DEFAULT_BUCKSBUS_MODES)
  const [bucksBusAssets, setBucksBusAssets] = useState<BucksBusAssetOption[]>(getStablecoinAssets([
    { id: "USDT.ERC20", symbol: "USDT", network: "Ethereum", label: "Tether (USDT.ERC20)" },
    { id: "USDC.ERC20", symbol: "USDC", network: "Ethereum", label: "USD Coin (USDC.ERC20)" },
  ]))
  const [bucksBusFiatProviders, setBucksBusFiatProviders] = useState<BucksBusFiatProviderOption[]>(DEFAULT_BUCKSBUS_FIAT_PROVIDERS)

  const [formData, setFormData] = useState({
    provider: "pay_agency" as PaymentProvider,
    bucksbus_mode: DEFAULT_BUCKSBUS_MODE as BucksBusMode,
    bucksbus_payment_asset_id: DEFAULT_BUCKSBUS_ASSET_ID,
    bucksbus_fiat_provider: "banxa",
    bucksbus_fiat_asset_id: "USD",
    email: "",
    firstName: "",
    lastName: "",
    phone: "",
    address: "",
    city: "",
    state: "",
    zip: "",
    country: "US",
    cardNumber: "",
    expiry: "",
    cvc: "",
  })

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const metadata = await fetchPaymentProviderMetadata(formData.country || "US")
      if (cancelled) return
      setAvailableProviders(metadata.available_providers || ["pay_agency"])
      setBucksBusModes((metadata.bucksbus_modes?.length ? metadata.bucksbus_modes : DEFAULT_BUCKSBUS_MODES) as BucksBusMode[])
      const stableAssets = getStablecoinAssets(metadata.bucksbus_assets || [])
      setBucksBusAssets(stableAssets)
      const fiatProviders = metadata.bucksbus_fiat_providers?.length
        ? metadata.bucksbus_fiat_providers
        : DEFAULT_BUCKSBUS_FIAT_PROVIDERS
      setBucksBusFiatProviders(fiatProviders)
      const orderedProviders = orderFiatProvidersByCountry(fiatProviders, formData.country || "US")
      setFormData((prev) => ({
        ...prev,
        provider: (metadata.default_provider && metadata.available_providers?.includes(metadata.default_provider)
          ? metadata.default_provider
          : prev.provider) as PaymentProvider,
        bucksbus_mode: (metadata.default_bucksbus_mode || prev.bucksbus_mode) as BucksBusMode,
        bucksbus_payment_asset_id: stableAssets.find((asset) => asset.id === metadata.default_bucksbus_asset_id)?.id
          || prev.bucksbus_payment_asset_id
          || stableAssets[0]?.id
          || DEFAULT_BUCKSBUS_ASSET_ID,
        bucksbus_fiat_provider: metadata.default_bucksbus_fiat_provider
          || prev.bucksbus_fiat_provider
          || orderedProviders[0]?.id
          || getDefaultFiatProviderByCountry(fiatProviders, formData.country || "US"),
      }))
    })()
    return () => {
      cancelled = true
    }
  }, [formData.country])

  const subtotal = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0)
  const shipping = subtotal > 150 ? 0 : 9.99
  const tax = subtotal * 0.08
  const platformFee = (subtotal + shipping + tax) * 0.15 // 15% platform fee
  const total = subtotal + shipping + tax + platformFee

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target

    if (name === "country") {
      const orderedProviders = orderFiatProvidersByCountry(bucksBusFiatProviders, value)
      setFormData((prev) => ({
        ...prev,
        country: value,
        bucksbus_fiat_provider: orderedProviders.find((provider) => provider.id === prev.bucksbus_fiat_provider)?.id
          || getDefaultFiatProviderByCountry(bucksBusFiatProviders, value),
      }))
      return
    }

    // Handle phone number - only allow 10 digits (no country code)
    if (name === "phone") {
      // Remove all non-digit characters
      const digitsOnly = value.replace(/\D/g, "")
      // Limit to 10 digits
      const limitedDigits = digitsOnly.slice(0, 10)
      setFormData((prev) => ({ ...prev, [name]: limitedDigits }))
    } else if (name === "zip") {
      // Handle ZIP - only allow up to 5 digits
      const digitsOnly = value.replace(/\D/g, "")
      const limitedDigits = digitsOnly.slice(0, 5)
      setFormData((prev) => ({ ...prev, [name]: limitedDigits }))
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }))
    }
  }

  const handleSelectChange = (name: string, value: string) => {
    setFormData((prev) => {
      if (name === "provider") {
        return { ...prev, provider: value as PaymentProvider }
      }
      if (name === "bucksbus_mode") {
        const nextMode = value as BucksBusMode
        const stableAssets = getStablecoinAssets(bucksBusAssets)
        return {
          ...prev,
          bucksbus_mode: nextMode,
          bucksbus_payment_asset_id: stableAssets.find((asset) => asset.id === prev.bucksbus_payment_asset_id)?.id
            || stableAssets[0]?.id
            || prev.bucksbus_payment_asset_id,
        }
      }
      return { ...prev, [name]: value }
    })
  }

  const handleNext = () => {
    if (step === "details") {
      // Validate all required fields including address fields
      if (!formData.email || !formData.firstName || !formData.lastName || !formData.phone ||
        !formData.address || !formData.country || !formData.city || !formData.state || !formData.zip) {
        toast.error("Please provide all required shipping details")
        return
      }

      // Validate name length (minimum 5 characters)
      if (formData.firstName.trim().length < 5) {
        toast.error("First name must be at least 5 characters long")
        return
      }

      if (formData.lastName.trim().length < 5) {
        toast.error("Last name must be at least 5 characters long")
        return
      }

      // Validate email format
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
      if (!emailRegex.test(formData.email)) {
        toast.error("Please enter a valid email address")
        return
      }

      // Validate ZIP code (must be exactly 5 digits)
      if (formData.zip.length !== 5) {
        toast.error("ZIP Code must be exactly 5 digits")
        return
      }

      // Validate phone number (must be 10 digits)
      const phoneDigits = formData.phone.replace(/\D/g, "")
      if (phoneDigits.length !== 10) {
        toast.error("Phone number must be exactly 10 digits")
        return
      }

      setStep("payment")
    } else if (step === "payment") {
      if (formData.provider === "pay_agency") {
        if (!formData.cardNumber || !formData.expiry) {
          toast.error("Please provide valid card details")
          return
        }

        // Validate card number (remove spaces and check length)
        const cardDigits = formData.cardNumber.replace(/\D/g, "")
        if (cardDigits.length < 13 || cardDigits.length > 19) {
          toast.error("Please enter a valid card number")
          return
        }

        // Validate expiry date format (MM/YY)
        const expiryRegex = /^(0[1-9]|1[0-2])\/\d{2}$/
        if (!expiryRegex.test(formData.expiry)) {
          toast.error("Please enter expiry date in MM/YY format")
          return
        }
      } else {
        if (!formData.bucksbus_payment_asset_id) {
          toast.error("Please select a settlement asset")
          return
        }
        if (formData.bucksbus_mode === "fiat" && !formData.bucksbus_fiat_provider) {
          toast.error("Please select a fiat provider")
          return
        }
      }

      setStep("review")
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    // Final validation before submission
    if (!formData.email || !formData.firstName || !formData.lastName || !formData.phone ||
      !formData.address || !formData.country || !formData.city || !formData.state || !formData.zip) {
      toast.error("Please provide all required shipping details")
      setLoading(false)
      return
    }

    if (formData.firstName.trim().length < 5) {
      toast.error("First name must be at least 5 characters long")
      setLoading(false)
      return
    }

    if (formData.lastName.trim().length < 5) {
      toast.error("Last name must be at least 5 characters long")
      setLoading(false)
      return
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(formData.email)) {
      toast.error("Please enter a valid email address")
      setLoading(false)
      return
    }

    const phoneDigits = formData.phone.replace(/\D/g, "")
    if (phoneDigits.length !== 10) {
      toast.error("Phone number must be exactly 10 digits")
      setLoading(false)
      return
    }

    try {
      // Ensure total is a valid number - send as-is in dollars
      const totalValue = typeof total === "number" && !Number.isNaN(total) ? total : 0
      const orderId = `ORD-${Date.now()}`

      const payload: Record<string, unknown> = {
        provider: formData.provider,
        first_name: formData.firstName,
        last_name: formData.lastName,
        email: formData.email,
        phone_number: formData.phone ? `+1${formData.phone}` : "",
        amount: Math.floor(totalValue),
        currency: "USD",
        address: formData.address,
        country: formData.country,
        city: formData.city,
        state: formData.state,
        zip: formData.zip,
        redirect_url: `${window.location.origin}/payment-success`,
        order_id: orderId,
      }

      if (formData.provider === "pay_agency") {
        const [expMonthRaw, expYearShort] = formData.expiry.split("/")
        const expMonth = (expMonthRaw || "").padStart(2, "0")
        const expYear = expYearShort?.length === 2 ? `20${expYearShort}` : expYearShort
        payload.card_number = formData.cardNumber.replace(/\s+/g, "")
        payload.card_expiry_month = expMonth
        payload.card_expiry_year = expYear
        payload.card_cvv = formData.cvc
      } else {
        payload.bucksbus_mode = formData.bucksbus_mode
        payload.bucksbus_payment_asset_id = formData.bucksbus_payment_asset_id
        if (formData.bucksbus_mode === "fiat") {
          payload.bucksbus_fiat_provider = formData.bucksbus_fiat_provider
          payload.bucksbus_fiat_asset_id = formData.bucksbus_fiat_asset_id
        }
      }

      const result = await createPaymentRequest(payload)

      // Handle the new response format from Heroku backend
      const responseData: any = (result as any).response || result;
      const redirectUrl = responseData.redirect_url || (result as any).redirect_url || (result as any).payment_url;
      const status = responseData.status || (result as any).status;
      const message = responseData.message || (result as any).message;
      const detailData: any = responseData.data || (result as any).data;

      if (status === "REDIRECT" && redirectUrl) {
        toast.success("Redirecting to complete payment...")
        window.location.href = String(redirectUrl);
      } else if (status === "SUCCESS" || result.success || responseData.success) {
        toast.success(message || "Transaction processed successfully!");
        clearCart();

        // Construct query parameters for the success page
        const params = new URLSearchParams({
          transaction_id: detailData?.transaction_id || responseData?.transaction_id || result.transaction_id || "",
          status: "SUCCESS",
          message: message || "Transaction processed successfully!",
          amount: (detailData?.amount || result.amount || totalValue).toString(),
          currency: detailData?.currency || result.currency || "USD",
          order_id: detailData?.order_id || result.order_id || orderId
        });

        router.push(`/payment-success?${params.toString()}`);
      } else {
        // Handle backend validation errors
        let errorDescription = result.message || "Payment initialization failed. Please try again."

        const emptyFields = Array.isArray((result as any).empty_fields) ? (result as any).empty_fields as string[] : []
        const missingFields = Array.isArray((result as any).missing_fields) ? (result as any).missing_fields as string[] : []

        if (emptyFields.length > 0) {
          const fields = emptyFields.map((field: string) => field.charAt(0).toUpperCase() + field.slice(1).toLowerCase()).join(", ")
          errorDescription = `Please fill in: ${fields}`
        }

        if (missingFields.length > 0) {
          const fields = missingFields.map((field: string) => field.charAt(0).toUpperCase() + field.slice(1).toLowerCase()).join(", ")
          errorDescription = errorDescription + (errorDescription.includes("Please") ? ` and ${fields}` : `Missing: ${fields}`)
        }

        toast.error("Payment Failed", {
          description: errorDescription
        });
        setLoading(false);
      }
    } catch (error: any) {
      console.error('Checkout error:', error);

      let errorMessage = "Payment gateway communication failure."
      if (error?.payload?.message) {
        errorMessage = error.payload.message
      } else if (error.message) {
        errorMessage = error.message
      } else if (error instanceof TypeError && error.message.includes('fetch')) {
        errorMessage = "Network error. Please check your connection and try again."
      }

      toast.error("Process Halted", {
        description: errorMessage
      });
      setLoading(false);
    }
  }

  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <main className="pt-40 pb-24 px-4 text-center">
          <FlaskConical className="h-16 w-16 text-muted-foreground mx-auto mb-6 opacity-20" />
          <h1 className="text-3xl font-serif font-light mb-4 text-foreground">Procurement Terminal Empty</h1>
          <p className="text-muted-foreground mb-10">No items detected in current research batch.</p>
          <Button onClick={() => router.push("/shop")} variant="outline" className="rounded-full px-8 h-12 font-bold tracking-widest uppercase text-[10px]">
            Back to Repository
          </Button>
        </main>
        <Footer />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      <Navigation />

      <main className="pt-32 pb-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-16">

          {/* Main Checkout Flow */}
          <div className="lg:col-span-8 space-y-12">

            {/* Progress Header */}
            <div className="flex items-center justify-between relative max-w-lg mx-auto mb-16">
              <div className="absolute top-1/2 left-0 w-full h-0.5 bg-border -translate-y-1/2 z-0" />
              {[
                { id: "details", icon: Truck, label: "Logistics" },
                { id: "payment", icon: CreditCard, label: "Authorization" },
                { id: "review", icon: ShieldCheck, label: "Review" }
              ].map((s, i) => (
                <div key={s.id} className="relative z-10 flex flex-col items-center gap-3">
                  <div className={`h-12 w-12 rounded-full flex items-center justify-center border-2 transition-all duration-500 ${step === s.id ? "bg-accent border-accent text-accent-foreground shadow-lg shadow-accent/20" :
                    (i < ["details", "payment", "review"].indexOf(step)) ? "bg-emerald-500 border-emerald-500 text-white" : "bg-background border-border text-muted-foreground"
                    }`}>
                    {(i < ["details", "payment", "review"].indexOf(step)) ? <CheckCircle2 className="h-6 w-6" /> : <s.icon className="h-5 w-5" />}
                  </div>
                  <span className={`text-[10px] font-bold uppercase tracking-widest ${step === s.id ? "text-accent" : "text-muted-foreground"}`}>{s.label}</span>
                </div>
              ))}
            </div>

            {/* Form Content */}
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">

              {step === "details" && (
                <div className="space-y-8">
                  <div className="p-8 bg-muted/20 border border-border/50 rounded-[32px] space-y-6">
                    <h2 className="text-xl font-serif font-light text-foreground">Secure Shipment Logistics</h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="md:col-span-1">
                        <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest ml-1 mb-2 block">Researcher Email *</label>
                        <Input name="email" type="email" value={formData.email} onChange={handleChange} placeholder="clinical-contact@laboratory.com" required className="h-12 rounded-xl bg-background border-border/50 focus:border-accent" />
                      </div>
                      <div className="md:col-span-1">
                        <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest ml-1 mb-2 block">Phone Number *</label>
                        <Input name="phone" type="tel" value={formData.phone} onChange={handleChange} placeholder="1234567890" required maxLength={10} pattern="[0-9]{10}" className="h-12 rounded-xl bg-background border-border/50 focus:border-accent" />
                        <p className="text-[9px] text-muted-foreground mt-1 ml-1">Don't add country code. Enter 10 digits only.</p>
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest ml-1 mb-2 block">First Name *</label>
                        <Input name="firstName" value={formData.firstName} onChange={handleChange} placeholder="First Name (min 5 characters)" required minLength={5} className="h-12 rounded-xl bg-background border-border/50" />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest ml-1 mb-2 block">Last Name *</label>
                        <Input name="lastName" value={formData.lastName} onChange={handleChange} placeholder="Last Name (min 5 characters)" required minLength={5} className="h-12 rounded-xl bg-background border-border/50" />
                      </div>
                      <div className="md:col-span-2">
                        <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest ml-1 mb-2 block">Delivery Address *</label>
                        <Input name="address" value={formData.address} onChange={handleChange} placeholder="Facility Address / Apartment" required className="h-12 rounded-xl bg-background border-border/50" />
                      </div>
                      <div className="grid grid-cols-4 gap-4 md:col-span-2">
                        <div className="md:col-span-1">
                          <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest ml-1 mb-2 block">Country *</label>
                          <select
                            name="country"
                            value={formData.country}
                            onChange={handleChange}
                            required
                            className="h-12 w-full rounded-xl bg-background border border-border/50 px-3 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                          >
                            <option value="US">United States</option>
                            <option value="GB">United Kingdom</option>
                            <option value="CA">Canada</option>
                            <option value="AU">Australia</option>
                            <option value="DE">Germany</option>
                            <option value="FR">France</option>
                            <option value="IT">Italy</option>
                            <option value="ES">Spain</option>
                            <option value="NL">Netherlands</option>
                            <option value="BE">Belgium</option>
                            <option value="CH">Switzerland</option>
                            <option value="AT">Austria</option>
                            <option value="SE">Sweden</option>
                            <option value="NO">Norway</option>
                            <option value="DK">Denmark</option>
                            <option value="FI">Finland</option>
                            <option value="IE">Ireland</option>
                            <option value="PT">Portugal</option>
                            <option value="GR">Greece</option>
                            <option value="PL">Poland</option>
                            <option value="CZ">Czech Republic</option>
                            <option value="HU">Hungary</option>
                            <option value="RO">Romania</option>
                            <option value="BG">Bulgaria</option>
                            <option value="HR">Croatia</option>
                            <option value="SK">Slovakia</option>
                            <option value="SI">Slovenia</option>
                            <option value="EE">Estonia</option>
                            <option value="LV">Latvia</option>
                            <option value="LT">Lithuania</option>
                            <option value="LU">Luxembourg</option>
                            <option value="MT">Malta</option>
                            <option value="CY">Cyprus</option>
                            <option value="JP">Japan</option>
                            <option value="KR">South Korea</option>
                            <option value="CN">China</option>
                            <option value="IN">India</option>
                            <option value="SG">Singapore</option>
                            <option value="HK">Hong Kong</option>
                            <option value="MY">Malaysia</option>
                            <option value="TH">Thailand</option>
                            <option value="ID">Indonesia</option>
                            <option value="PH">Philippines</option>
                            <option value="VN">Vietnam</option>
                            <option value="NZ">New Zealand</option>
                            <option value="BR">Brazil</option>
                            <option value="MX">Mexico</option>
                            <option value="AR">Argentina</option>
                            <option value="CL">Chile</option>
                            <option value="CO">Colombia</option>
                            <option value="PE">Peru</option>
                            <option value="ZA">South Africa</option>
                            <option value="AE">United Arab Emirates</option>
                            <option value="SA">Saudi Arabia</option>
                            <option value="IL">Israel</option>
                            <option value="TR">Turkey</option>
                            <option value="RU">Russia</option>
                            <option value="UA">Ukraine</option>
                          </select>
                        </div>
                        <div className="md:col-span-1">
                          <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest ml-1 mb-2 block">City *</label>
                          <Input name="city" value={formData.city} onChange={handleChange} placeholder="City" required className="h-12 rounded-xl bg-background border-border/50" />
                        </div>
                        <div className="md:col-span-1">
                          <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest ml-1 mb-2 block">State *</label>
                          <Select onValueChange={(val) => handleSelectChange("state", val)} value={formData.state}>
                            <SelectTrigger className="h-12 w-full rounded-xl bg-background border border-border/50 px-4 text-sm focus:border-accent focus:ring-2 focus:ring-accent/20 transition-all text-left">
                              <SelectValue placeholder="Select State" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="AL">AL - Alabama</SelectItem>
                              <SelectItem value="AK">AK - Alaska</SelectItem>
                              <SelectItem value="AZ">AZ - Arizona</SelectItem>
                              <SelectItem value="AR">AR - Arkansas</SelectItem>
                              <SelectItem value="CA">CA - California</SelectItem>
                              <SelectItem value="CO">CO - Colorado</SelectItem>
                              <SelectItem value="CT">CT - Connecticut</SelectItem>
                              <SelectItem value="DE">DE - Delaware</SelectItem>
                              <SelectItem value="FL">FL - Florida</SelectItem>
                              <SelectItem value="GA">GA - Georgia</SelectItem>
                              <SelectItem value="HI">HI - Hawaii</SelectItem>
                              <SelectItem value="ID">ID - Idaho</SelectItem>
                              <SelectItem value="IL">IL - Illinois</SelectItem>
                              <SelectItem value="IN">IN - Indiana</SelectItem>
                              <SelectItem value="IA">IA - Iowa</SelectItem>
                              <SelectItem value="KS">KS - Kansas</SelectItem>
                              <SelectItem value="KY">KY - Kentucky</SelectItem>
                              <SelectItem value="LA">LA - Louisiana</SelectItem>
                              <SelectItem value="ME">ME - Maine</SelectItem>
                              <SelectItem value="MD">MD - Maryland</SelectItem>
                              <SelectItem value="MA">MA - Massachusetts</SelectItem>
                              <SelectItem value="MI">MI - Michigan</SelectItem>
                              <SelectItem value="MN">MN - Minnesota</SelectItem>
                              <SelectItem value="MS">MS - Mississippi</SelectItem>
                              <SelectItem value="MO">MO - Missouri</SelectItem>
                              <SelectItem value="MT">MT - Montana</SelectItem>
                              <SelectItem value="NE">NE - Nebraska</SelectItem>
                              <SelectItem value="NV">NV - Nevada</SelectItem>
                              <SelectItem value="NH">NH - New Hampshire</SelectItem>
                              <SelectItem value="NJ">NJ - New Jersey</SelectItem>
                              <SelectItem value="NM">NM - New Mexico</SelectItem>
                              <SelectItem value="NY">NY - New York</SelectItem>
                              <SelectItem value="NC">NC - North Carolina</SelectItem>
                              <SelectItem value="ND">ND - North Dakota</SelectItem>
                              <SelectItem value="OH">OH - Ohio</SelectItem>
                              <SelectItem value="OK">OK - Oklahoma</SelectItem>
                              <SelectItem value="OR">OR - Oregon</SelectItem>
                              <SelectItem value="PA">PA - Pennsylvania</SelectItem>
                              <SelectItem value="RI">RI - Rhode Island</SelectItem>
                              <SelectItem value="SC">SC - South Carolina</SelectItem>
                              <SelectItem value="SD">SD - South Dakota</SelectItem>
                              <SelectItem value="TN">TN - Tennessee</SelectItem>
                              <SelectItem value="TX">TX - Texas</SelectItem>
                              <SelectItem value="UT">UT - Utah</SelectItem>
                              <SelectItem value="VT">VT - Vermont</SelectItem>
                              <SelectItem value="VA">VA - Virginia</SelectItem>
                              <SelectItem value="WA">WA - Washington</SelectItem>
                              <SelectItem value="WV">WV - West Virginia</SelectItem>
                              <SelectItem value="WI">WI - Wisconsin</SelectItem>
                              <SelectItem value="WY">WY - Wyoming</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="md:col-span-1">
                          <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest ml-1 mb-2 block">ZIP/Postal Code *</label>
                          <Input name="zip" value={formData.zip} onChange={handleChange} placeholder="10001" required maxLength={5} className="h-12 rounded-xl bg-background border-border/50 focus:border-accent" />
                        </div>
                      </div>
                    </div>
                  </div>
                  <Button onClick={handleNext} className="w-full bg-accent text-accent-foreground hover:bg-accent/90 h-14 rounded-2xl font-bold tracking-widest uppercase text-xs gap-3">
                    Continue to Authorization <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              )}

              {step === "payment" && (
                <div className="space-y-8">
                  <div className="p-8 bg-muted/20 border border-border/50 rounded-[32px] space-y-6">
                    <div className="flex items-center justify-between">
                      <h2 className="text-xl font-serif font-light text-foreground">Secure Authorization</h2>
                      <Lock className="h-4 w-4 text-emerald-500" />
                    </div>

                    <div className="space-y-4">
                      <div>
                        <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest ml-1 mb-2 block">
                          Payment Provider
                        </label>
                        <Select onValueChange={(val) => handleSelectChange("provider", val)} value={formData.provider}>
                          <SelectTrigger className="h-12 w-full rounded-xl bg-background border border-border/50 px-4 text-sm">
                            <SelectValue placeholder="Select provider" />
                          </SelectTrigger>
                          <SelectContent>
                            {availableProviders.includes("pay_agency") && (
                              <SelectItem value="pay_agency">Card Checkout (PayAgency)</SelectItem>
                            )}
                            {availableProviders.includes("bucksbus") && (
                              <SelectItem value="bucksbus">BucksBus Checkout</SelectItem>
                            )}
                          </SelectContent>
                        </Select>
                      </div>

                      {formData.provider === "bucksbus" && (
                        <>
                          <div>
                            <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest ml-1 mb-2 block">
                              BucksBus Flow
                            </label>
                            <Select onValueChange={(val) => handleSelectChange("bucksbus_mode", val)} value={formData.bucksbus_mode}>
                              <SelectTrigger className="h-12 w-full rounded-xl bg-background border border-border/50 px-4 text-sm">
                                <SelectValue placeholder="Select BucksBus flow" />
                              </SelectTrigger>
                              <SelectContent>
                                {bucksBusModes.includes("fiat") && <SelectItem value="fiat">Fiat On-Ramp</SelectItem>}
                                {bucksBusModes.includes("crypto") && <SelectItem value="crypto">Crypto</SelectItem>}
                              </SelectContent>
                            </Select>
                          </div>

                          <div>
                            <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest ml-1 mb-2 block">
                              Stablecoin Settlement Asset
                            </label>
                            <Select onValueChange={(val) => handleSelectChange("bucksbus_payment_asset_id", val)} value={formData.bucksbus_payment_asset_id}>
                              <SelectTrigger className="h-12 w-full rounded-xl bg-background border border-border/50 px-4 text-sm">
                                <SelectValue placeholder="Select stablecoin asset" />
                              </SelectTrigger>
                              <SelectContent>
                                {bucksBusAssets.map((asset) => (
                                  <SelectItem key={asset.id} value={asset.id}>
                                    {asset.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>

                          {formData.bucksbus_mode === "fiat" && (
                            <div>
                              <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest ml-1 mb-2 block">
                                Fiat Provider
                              </label>
                              <Select onValueChange={(val) => handleSelectChange("bucksbus_fiat_provider", val)} value={formData.bucksbus_fiat_provider}>
                                <SelectTrigger className="h-12 w-full rounded-xl bg-background border border-border/50 px-4 text-sm">
                                  <SelectValue placeholder="Select fiat provider" />
                                </SelectTrigger>
                                <SelectContent>
                                  {orderFiatProvidersByCountry(bucksBusFiatProviders, formData.country).map((provider) => (
                                    <SelectItem key={provider.id} value={provider.id}>
                                      {provider.label}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                          )}
                        </>
                      )}

                      {formData.provider === "pay_agency" && (
                        <>
                          <div>
                            <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest ml-1 mb-2 block">Card Number</label>
                            <Input name="cardNumber" value={formData.cardNumber} onChange={handleChange} placeholder="4242 4242 4242 4242" className="h-12 rounded-xl bg-background border-border/50" />
                          </div>
                          <div className="grid grid-cols-2 gap-4">
                            <div>
                              <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest ml-1 mb-2 block">Expiry Date</label>
                              <Input name="expiry" value={formData.expiry} onChange={handleChange} placeholder="MM/YY" className="h-12 rounded-xl bg-background border-border/50" />
                            </div>
                            <div>
                              <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest ml-1 mb-2 block">CVC CODE</label>
                              <Input name="cvc" value={formData.cvc} onChange={handleChange} placeholder="XXX" className="h-12 rounded-xl bg-background border-border/50" />
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                    <p className="text-[10px] text-muted-foreground text-center">
                      All transactions are processed using high-security 256-bit AES encryption protocols.
                    </p>
                  </div>
                  <div className="flex gap-4">
                    <Button onClick={() => setStep("details")} variant="outline" className="h-14 rounded-2xl px-8 flex items-center gap-2 font-bold tracking-widest uppercase text-xs">
                      <ChevronLeft className="h-4 w-4" /> Back
                    </Button>
                    <Button onClick={handleNext} className="flex-1 bg-accent text-accent-foreground hover:bg-accent/90 h-14 rounded-2xl font-bold tracking-widest uppercase text-xs gap-3">
                      Proceed to Final Review <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}

              {step === "review" && (
                <div className="space-y-8">
                  <div className="p-8 bg-muted/20 border border-border/50 rounded-[32px] space-y-6">
                    <h2 className="text-xl font-serif font-light text-foreground">Final Protocol Authorization</h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                      <div className="space-y-2">
                        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Shipping Destination</p>
                        <p className="text-sm font-medium">{formData.firstName} {formData.lastName}</p>
                        <p className="text-sm text-muted-foreground">{formData.address}, {formData.city}, {formData.state} {formData.zip}</p>
                      </div>
                      <div className="space-y-2">
                        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Payment Protocol</p>
                        {formData.provider === "pay_agency" ? (
                          <div className="flex items-center gap-2">
                            <CreditCard className="h-4 w-4 text-accent" />
                            <p className="text-sm font-medium">VISA ending in {formData.cardNumber.slice(-4) || "4242"}</p>
                          </div>
                        ) : (
                          <div className="space-y-1 text-sm">
                            <p className="font-medium">
                              BucksBus {formData.bucksbus_mode === "fiat" ? "Fiat On-Ramp" : "Crypto"}
                            </p>
                            <p className="text-muted-foreground">
                              Settlement: {formData.bucksbus_payment_asset_id}
                              {formData.bucksbus_mode === "fiat" ? ` via ${formData.bucksbus_fiat_provider}` : ""}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  <Button onClick={handleSubmit} disabled={loading} className="w-full bg-accent text-accent-foreground hover:bg-accent/90 h-16 rounded-2xl font-bold tracking-[0.2em] uppercase text-sm gap-3 shadow-2xl shadow-accent/40">
                    {loading ? "Authorizing Security clearance..." : "Authorize Procurement Mission"}
                  </Button>
                  <Button onClick={() => setStep("payment")} variant="ghost" className="w-full text-muted-foreground hover:text-foreground h-12 rounded-xl text-[10px] font-bold uppercase tracking-widest">
                    Modify Authorization Details
                  </Button>
                </div>
              )}

            </div>
          </div>

          {/* Allocation Sidebar */}
          <div className="lg:col-span-4">
            <div className="p-8 bg-background border border-border shadow-2xl shadow-accent/5 rounded-[40px] sticky top-32 space-y-8 overflow-hidden">
              <div className="absolute -top-12 -right-12 h-40 w-40 bg-accent/5 rounded-full blur-3xl" />

              <div>
                <h2 className="font-serif text-2xl font-light text-foreground mb-1">Batch Allocation</h2>
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Scientific Inventory Review</p>
              </div>

              <div className="space-y-4 max-h-[300px] overflow-y-auto pr-2 no-scrollbar">
                {items.map((item) => (
                  <div key={item.product.id} className="flex gap-4 group">
                    <div className="h-12 w-12 rounded-xl bg-muted overflow-hidden flex-shrink-0 border border-border/50">
                      <img src={item.product.image} alt={item.product.name} className="w-full h-full object-cover" loading="lazy" />
                    </div>
                    <div className="flex-1 space-y-0.5">
                      <p className="text-[13px] font-medium leading-tight">{item.product.name}</p>
                      <div className="flex justify-between items-baseline">
                        <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-tight">QTY: {item.quantity}</p>
                        <p className="text-sm font-serif font-medium">${(item.product.price * item.quantity).toFixed(2)}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-3 pt-6 border-t border-border/50">
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground font-medium uppercase tracking-widest">Subtotal</span>
                  <span className="text-foreground font-bold">${subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground font-medium uppercase tracking-widest">Logistics</span>
                  <span className="text-foreground font-bold">{shipping === 0 ? "Comp." : `$${shipping.toFixed(2)}`}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground font-medium uppercase tracking-widest">Gov. Tax</span>
                  <span className="text-foreground font-bold">${tax.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground font-medium uppercase tracking-widest">Platform Fee (15%)</span>
                  <span className="text-foreground font-bold">${platformFee.toFixed(2)}</span>
                </div>
              </div>

              <div className="pt-6 border-t border-border flex justify-between items-baseline">
                <span className="text-sm font-bold uppercase tracking-[0.2em] text-foreground">Total Value</span>
                <div className="text-right">
                  <span className="text-3xl font-serif font-light text-foreground">${total.toFixed(2)}</span>
                  <p className="text-[9px] text-muted-foreground mt-1 uppercase tracking-widest font-bold">Secure USD Rate</p>
                </div>
              </div>

              <div className="p-4 bg-muted/30 rounded-2xl flex items-center gap-3">
                <ShieldCheck className="h-4 w-4 text-emerald-500" />
                <p className="text-[10px] text-muted-foreground font-medium leading-relaxed">
                  Your data is encrypted using advanced clinical-standard security protocols to ensure complete research privacy.
                </p>
              </div>
            </div>
          </div>

        </div>
      </main>

      <Footer />
    </div>
  )
}
