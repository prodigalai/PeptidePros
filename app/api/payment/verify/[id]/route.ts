import { NextResponse } from 'next/server';

export async function GET(
    req: Request,
    { params }: { params: { id: string } }
) {
    try {
        const transactionId = params.id;
        const backendBaseUrl = (process.env.PAYMENT_BACKEND_URL || process.env.NEXT_PUBLIC_PAYMENT_BACKEND_URL || 'http://localhost:5000').replace(/\/+$/, '');
        const { searchParams } = new URL(req.url);
        const provider = searchParams.get('provider');
        const verifyUrl = provider
            ? `${backendBaseUrl}/api/payment/verify/${transactionId}?provider=${encodeURIComponent(provider)}`
            : `${backendBaseUrl}/api/payment/verify/${transactionId}`;

        const response = await fetch(verifyUrl, { method: 'GET' });

        let payload: any = { success: false, message: 'Verification gateway unavailable' };
        try {
            payload = await response.json();
        } catch {
            // ignore response parsing failures
        }

        return NextResponse.json(payload, { status: response.status });
    } catch (error: any) {
        console.error('API Verification Error:', error);
        return NextResponse.json({
            success: false,
            message: error.message || 'Internal Server Error'
        }, { status: 500 });
    }
}
