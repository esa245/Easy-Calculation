import { NextRequest, NextResponse } from 'next/server';
import { bindReferralCodeForDevice, sanitizeDeviceId } from '@/lib/licenseServer';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      deviceId?: unknown;
      referralCode?: unknown;
    };

    const deviceId = sanitizeDeviceId(body.deviceId);
    if (!deviceId) {
      return NextResponse.json(
        { ok: false, message: 'ডিভাইস শনাক্ত করা যায়নি।' },
        { status: 400 }
      );
    }

    const referralCode = typeof body.referralCode === 'string' ? body.referralCode : '';
    const result = await bindReferralCodeForDevice({ deviceId, referralCode });

    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch {
    return NextResponse.json(
      { ok: false, message: 'রেফার কোড যাচাই করতে সমস্যা হয়েছে।' },
      { status: 500 }
    );
  }
}
