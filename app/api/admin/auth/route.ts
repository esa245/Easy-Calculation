import { NextRequest, NextResponse } from 'next/server';
import { authenticateOrSetupAdmin, getAdminAuthSetupState } from '@/lib/licenseServer';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const state = await getAdminAuthSetupState();
    return NextResponse.json(state);
  } catch {
    return NextResponse.json(
      { error: 'অ্যাডমিন সেটআপ যাচাই করতে সমস্যা হয়েছে।' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      passcode?: unknown;
      mode?: unknown;
    };
    const passcode = typeof body.passcode === 'string' ? body.passcode : '';
    const mode = body.mode === 'setup' ? 'setup' : 'login';

    const result = await authenticateOrSetupAdmin({ passcode, mode });
    return NextResponse.json(result, { status: result.httpStatus });
  } catch {
    return NextResponse.json(
      { ok: false, message: 'অ্যাডমিন যাচাই করতে সমস্যা হয়েছে।' },
      { status: 500 }
    );
  }
}
