import { NextRequest, NextResponse } from 'next/server';
import { updateContactSettingsByAdmin, verifyAdminSessionToken } from '@/lib/licenseServer';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  if (!verifyAdminSessionToken(req.headers.get('authorization'))) {
    return NextResponse.json(
      { ok: false, message: 'অনুমোদিত অ্যাডমিন সেশন নয়। পুনরায় পাসকোড দিন।' },
      { status: 401 }
    );
  }

  try {
    const body = (await req.json().catch(() => ({}))) as {
      telegram?: unknown;
      telegramLabel?: unknown;
      whatsappChat?: unknown;
      whatsappGroup?: unknown;
      email?: unknown;
    };

    const result = await updateContactSettingsByAdmin(body);
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch {
    return NextResponse.json(
      { ok: false, message: 'যোগাযোগের তথ্য সংরক্ষণ করতে সমস্যা হয়েছে।' },
      { status: 500 }
    );
  }
}
