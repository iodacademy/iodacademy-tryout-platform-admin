import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { adminAuth, adminDb, initError } from '@/lib/firebaseAdmin';

export const ALLOWED_STAFF_ROLES = new Set(['super_admin', 'admin_lms', 'admin', 'staff']);

/**
 * Verifies that the incoming request has a valid Firebase session cookie
 * belonging to an active staff/admin user.
 */
export async function requireAdminSession(req) {
  const sessionCookie = req.cookies.get('session')?.value;
  if (!sessionCookie) {
    return {
      errorResponse: NextResponse.json(
        { error: 'Unauthorized: Sesi login tidak ditemukan' },
        { status: 401 }
      ),
    };
  }

  if (!adminAuth || !adminDb) {
    return {
      errorResponse: NextResponse.json(
        {
          error: 'Firebase Admin Error',
          details: initError || 'Initialization failed',
        },
        { status: 500 }
      ),
    };
  }

  try {
    const decodedClaims = await adminAuth.verifySessionCookie(sessionCookie, true);
    const staffDoc = await adminDb.collection('staff').doc(decodedClaims.uid).get();

    if (!staffDoc.exists) {
      return {
        errorResponse: NextResponse.json(
          { error: 'Forbidden: Akun bukan staf terdaftar' },
          { status: 403 }
        ),
      };
    }

    const staffData = staffDoc.data();
    const role = staffData?.role || decodedClaims.role;

    if (staffData?.isActive === false || !ALLOWED_STAFF_ROLES.has(role)) {
      return {
        errorResponse: NextResponse.json(
          { error: 'Forbidden: Akses ditolak untuk peran ini' },
          { status: 403 }
        ),
      };
    }

    return { user: decodedClaims, staffRole: role, staffData };
  } catch (error) {
    return {
      errorResponse: NextResponse.json(
        { error: 'Unauthorized: Sesi tidak valid atau kedaluwarsa' },
        { status: 401 }
      ),
    };
  }
}

/**
 * Guards /api/dev/* endpoints: disabled in production and requires
 * a matching x-dev-seed-secret header against process.env.DEV_SEED_SECRET.
 */
export function requireDevAccess(req) {
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.json(
      { error: 'Forbidden: Endpoint dev dinonaktifkan di production' },
      { status: 403 }
    );
  }

  const expectedSecret = process.env.DEV_SEED_SECRET;
  const providedSecret = req.headers.get('x-dev-seed-secret') || '';

  if (!expectedSecret) {
    return NextResponse.json(
      { error: 'Forbidden: DEV_SEED_SECRET belum dikonfigurasi' },
      { status: 403 }
    );
  }

  const expectedBuf = Buffer.from(expectedSecret, 'utf8');
  const providedBuf = Buffer.from(providedSecret, 'utf8');

  if (
    expectedBuf.length !== providedBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, providedBuf)
  ) {
    return NextResponse.json(
      { error: 'Forbidden: Secret dev tidak valid' },
      { status: 403 }
    );
  }

  return null;
}
