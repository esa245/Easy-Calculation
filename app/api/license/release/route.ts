import { NextRequest, NextResponse } from 'next/server';
import { releaseLicenseForDevice, sanitizeDeviceId } from '@/lib/licenseServer';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      deviceId?: unknown;
    };

    const deviceId = sanitizeDeviceId(body.deviceId);
    if (!deviceId) {
      return NextResponse.json(
        {
          errorCode: 'INVALID_DEVICE',
          message: 'ডিভাইস শনাক্ত করা যায়নি। অনুগ্রহ করে পেজটি রিলোড করে আবার চেষ্টা করুন।',
        },
        { status: 400 }
      );
    }

    const result = await releaseLicenseForDevice({ deviceId });

    return NextResponse.json({
      ok: true,
      released: result.released,
      ...result.status,
    });
  } catch {
    return NextResponse.json(
      {
        errorCode: 'SERVER_ERROR',
        message: 'কোড লগআউট/ক্যানসেল করতে সমস্যা হয়েছে। একটু পর আবার চেষ্টা করুন।',
      },
      { status: 500 }
    );
  }
}
