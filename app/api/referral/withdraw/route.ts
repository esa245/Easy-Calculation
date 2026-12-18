import { NextRequest, NextResponse } from 'next/server';
import { createWithdrawRequest, sanitizeDeviceId } from '@/lib/licenseServer';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      deviceId?: unknown;
      method?: unknown;
      walletNumber?: unknown;
      amount?: unknown;
    };

    const deviceId = sanitizeDeviceId(body.deviceId);
    if (!deviceId) {
      return NextResponse.json(
        { ok: false, message: 'ডিভাইস শনাক্ত করা যায়নি। পেজ রিলোড করে আবার চেষ্টা করুন।' },
        { status: 400 }
      );
    }

    const result = await createWithdrawRequest({
      deviceId,
      method: body.method,
      walletNumber: body.walletNumber,
      amount: body.amount,
    });

    return NextResponse.json(result, { status: result.httpStatus });
  } catch {
    return NextResponse.json(
      { ok: false, message: 'টাকা উত্তোলনের অনুরোধ পাঠাতে সমস্যা হয়েছে।' },
      { status: 500 }
    );
  }
}
