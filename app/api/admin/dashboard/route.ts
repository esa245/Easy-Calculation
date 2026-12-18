import { NextRequest, NextResponse } from 'next/server';
import { getAdminDashboardData, verifyAdminSessionToken } from '@/lib/licenseServer';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  if (!verifyAdminSessionToken(req.headers.get('authorization'))) {
    return NextResponse.json(
      { ok: false, message: 'অনুমোদিত অ্যাডমিন সেশন নয়। পুনরায় পাসকোড দিন।' },
      { status: 401 }
    );
  }

  try {
    const data = await getAdminDashboardData();
    return NextResponse.json({ ok: true, ...data });
  } catch {
    return NextResponse.json(
      { ok: false, message: 'অ্যাডমিন তথ্য লোড করতে সমস্যা হয়েছে।' },
      { status: 500 }
    );
  }
}
