import { NextRequest, NextResponse } from 'next/server';
import { activateLicenseCode, sanitizeDeviceId } from '@/lib/licenseServer';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      code?: unknown;
      deviceId?: unknown;
      deviceLabel?: unknown;
      trialStartedAt?: unknown;
      referredByCode?: unknown;
      ownerName?: unknown;
      businessName?: unknown;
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

    const rawCode = typeof body.code === 'string' ? body.code : '';
    const deviceLabel = typeof body.deviceLabel === 'string' ? body.deviceLabel : undefined;

    const result = await activateLicenseCode({
      rawCode,
      deviceId,
      deviceLabel,
      clientTrialStartedAt: body.trialStartedAt,
      referredByCode: body.referredByCode,
      ownerName: body.ownerName,
      businessName: body.businessName,
    });

    if (!result.ok) {
      return NextResponse.json(
        {
          errorCode: result.errorCode,
          message: result.message,
        },
        { status: result.httpStatus }
      );
    }

    return NextResponse.json({
      ok: true,
      alreadyActivatedOnThisDevice: result.alreadyActivatedOnThisDevice,
      ...result.status,
    });
  } catch {
    return NextResponse.json(
      {
        errorCode: 'SERVER_ERROR',
        message: 'সার্ভারে কোড যাচাই করতে সমস্যা হয়েছে। একটু পর আবার চেষ্টা করুন।',
      },
      { status: 500 }
    );
  }
}
