import { NextRequest, NextResponse } from 'next/server';
import { updateWithdrawStatusByAdmin, verifyAdminSessionToken } from '@/lib/licenseServer';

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
      id?: unknown;
      status?: unknown;
      note?: unknown;
    };

    const id = typeof body.id === 'string' ? body.id.trim() : '';
    const status = body.status === 'paid' || body.status === 'rejected' ? body.status : null;
    if (!id || !status) {
      return NextResponse.json(
        { ok: false, message: 'সঠিক অনুরোধ ও স্ট্যাটাস নির্বাচন করুন।' },
        { status: 400 }
      );
    }

    const result = await updateWithdrawStatusByAdmin({
      id,
      status,
      note: typeof body.note === 'string' ? body.note : undefined,
    });

    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch {
    return NextResponse.json(
      { ok: false, message: 'উত্তোলন স্ট্যাটাস পরিবর্তন করতে সমস্যা হয়েছে।' },
      { status: 500 }
    );
  }
}
