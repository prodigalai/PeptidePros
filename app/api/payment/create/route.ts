import { NextResponse } from 'next/server';

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const backendBaseUrl = (process.env.PAYMENT_BACKEND_URL || process.env.NEXT_PUBLIC_PAYMENT_BACKEND_URL || 'http://localhost:5000').replace(/\/+$/, '');

        const response = await fetch(`${backendBaseUrl}/api/payment/create`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
        });

        let payload: any = { success: false, message: 'Payment gateway unavailable' };
        try {
            payload = await response.json();
        } catch {
            // ignore response parsing failures
        }

        return NextResponse.json(payload, { status: response.status });
    } catch (error: any) {
        console.error('API Error:', error);
        return NextResponse.json({
            success: false,
            message: error.message || 'Internal Server Error'
        }, { status: 500 });
    }
}
