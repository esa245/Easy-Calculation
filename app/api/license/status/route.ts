import { NextRequest, NextResponse } from 'next/server';
import { getOrInitDeviceStatus, sanitizeDeviceId } from '@/lib/licenseServer';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const deviceId = sanitizeDeviceId(req.nextUrl.searchParams.get('deviceId'));
    if (!deviceId) {
      return NextResponse.json(
        { error: 'সঠিক ডিভাইস আইডি পাওয়া যায়নি।' },
        { status: 400 }
      );
    }

    const rawStart = req.nextUrl.searchParams.get('trialStartedAt');
    const clientTrialStartedAt = rawStart ? Number(rawStart) : undefined;
    const referredByCode = req.nextUrl.searchParams.get('referredByCode');

    const status = await getOrInitDeviceStatus({
      deviceId,
      clientTrialStartedAt,
      referredByCode,
    });

    return NextResponse.json(status);
  } catch {
    return NextResponse.json(
      { error: 'লাইসেন্স স্ট্যাটাস যাচাই করতে সমস্যা হয়েছে।' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      deviceId?: unknown;
      trialStartedAt?: unknown;
      referredByCode?: unknown;
      ownerName?: unknown;
      businessName?: unknown;
    };
    const deviceId = sanitizeDeviceId(body.deviceId);
    if (!deviceId) {
      return NextResponse.json(
        { error: 'সঠিক ডিভাইস আইডি পাওয়া যায়নি।' },
        { status: 400 }
      );
    }

    const status = await getOrInitDeviceStatus({
      deviceId,
      clientTrialStartedAt: body.trialStartedAt,
      referredByCode: body.referredByCode,
      ownerName: body.ownerName,
      businessName: body.businessName,
    });

    return NextResponse.json(status);
  } catch {
    return NextResponse.json(
      { error: 'লাইসেন্স স্ট্যাটাস যাচাই করতে সমস্যা হয়েছে।' },
      { status: 500 }
    );
  }
}
