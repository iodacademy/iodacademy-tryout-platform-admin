import { NextResponse } from 'next/server';
import { adminAuth, adminDb } from '@/lib/firebaseAdmin';
import { ALLOWED_STAFF_ROLES } from '@/lib/apiAuth';
import { FieldValue } from 'firebase-admin/firestore';

export async function POST(req) {
  try {
    if (!adminAuth || !adminDb) {
      return NextResponse.json({ error: 'Firebase Admin tidak terinisialisasi. Periksa .env.local' }, { status: 500 });
    }

    const { idToken } = await req.json();

    if (!idToken) {
      return NextResponse.json({ error: 'Token tidak valid' }, { status: 401 });
    }

    const decodedToken = await adminAuth.verifyIdToken(idToken);

    // Ensure the authenticated user is an active staff member with an allowed role
    const staffRef = adminDb.collection('staff').doc(decodedToken.uid);
    const staffSnap = await staffRef.get();
    const staffData = staffSnap.data();
    const staffRole = staffData?.role || decodedToken.role;
    if (!staffSnap.exists || staffData?.isActive === false || !ALLOWED_STAFF_ROLES.has(staffRole)) {
      return NextResponse.json({ error: 'Akun staf tidak terdaftar, tidak aktif, atau tidak memiliki izin' }, { status: 403 });
    }

    await staffRef.update({
      lastLogin: FieldValue.serverTimestamp()
    });

    // Create session cookie (expires in 5 days)
    const expiresIn = 60 * 60 * 24 * 5 * 1000;
    const sessionCookie = await adminAuth.createSessionCookie(idToken, { expiresIn });

    const response = NextResponse.json({ success: true }, { status: 200 });

    response.cookies.set('session', sessionCookie, {
      maxAge: expiresIn / 1000,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      sameSite: 'lax',
    });

    return response;
  } catch (error) {
    console.error('Session login error:', error);
    return NextResponse.json({ error: 'Gagal membuat sesi login' }, { status: 401 });
  }
}
