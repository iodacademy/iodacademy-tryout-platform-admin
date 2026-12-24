import { NextResponse } from 'next/server';
import { adminAuth, adminDb, initError } from '@/lib/firebaseAdmin';
import { ALLOWED_STAFF_ROLES } from '@/lib/apiAuth';

const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 5;
const failedAttemptsByIp = new Map();

function getClientIp(req) {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.headers.get('x-real-ip') || 'unknown';
}

function isRateLimited(ip) {
  const now = Date.now();
  const entry = failedAttemptsByIp.get(ip);
  if (!entry) return false;
  if (now - entry.firstAttemptAt > RATE_LIMIT_WINDOW_MS) {
    failedAttemptsByIp.delete(ip);
    return false;
  }
  return entry.count >= MAX_FAILED_ATTEMPTS;
}

function recordFailedAttempt(ip) {
  const now = Date.now();
  const entry = failedAttemptsByIp.get(ip);
  if (!entry || now - entry.firstAttemptAt > RATE_LIMIT_WINDOW_MS) {
    failedAttemptsByIp.set(ip, { count: 1, firstAttemptAt: now });
  } else {
    entry.count += 1;
  }
}

export async function POST(req) {
  try {
    const clientIp = getClientIp(req);
    if (isRateLimited(clientIp)) {
      return NextResponse.json(
        { error: 'Terlalu banyak percobaan login gagal. Coba lagi dalam 15 menit.' },
        { status: 429, headers: { 'Retry-After': '900' } }
      );
    }

    if (!adminAuth || !adminDb) {
      return NextResponse.json({ 
        error: 'Firebase Admin Error', 
        details: initError || 'Initialization failed without specific error.' 
      }, { status: 500 });
    }

    const body = await req.json();
    const pin = typeof body?.pin === 'string' ? body.pin.trim() : '';

    if (!pin || pin.length < 8) {
      recordFailedAttempt(clientIp);
      return NextResponse.json({ error: 'Format kode akses tidak valid' }, { status: 400 });
    }

    // Query staff collection
    const staffSnapshot = await adminDb.collection('staff').where('accessCode', '==', pin).limit(1).get();

    if (staffSnapshot.empty) {
      recordFailedAttempt(clientIp);
      return NextResponse.json({ error: 'Kode akses salah atau tidak ditemukan' }, { status: 401 });
    }

    const staffDoc = staffSnapshot.docs[0];
    const staffData = staffDoc.data();

    if (staffData?.isActive === false || !ALLOWED_STAFF_ROLES.has(staffData?.role)) {
      recordFailedAttempt(clientIp);
      return NextResponse.json({ error: 'Akun staf tidak aktif atau tidak memiliki izin' }, { status: 403 });
    }

    failedAttemptsByIp.delete(clientIp);
    let uid = staffDoc.id;

    // Check if account exists in Firebase Auth, if not, create/sync it
    try {
      await adminAuth.getUser(uid);
    } catch (error) {
      if (error.code === 'auth/user-not-found') {
        try {
          // Try finding by email
          const userByEmail = await adminAuth.getUserByEmail(staffData.email);
          uid = userByEmail.uid;
          // Note: In a production app, you might want to update the staff record ID 
          // or link them, but for now we'll just use the found UID.
        } catch (emailError) {
          if (emailError.code === 'auth/user-not-found') {
            // Truly doesn't exist, create it now (Auto-provisioning)
            const newUser = await adminAuth.createUser({
              uid: uid,
              email: staffData.email,
              displayName: staffData.name,
              photoURL: staffData.photoURL || null,
            });
            uid = newUser.uid;
          } else {
            throw emailError;
          }
        }
      } else {
        throw error;
      }
    }

    // Generate custom token with identity claims
    const customToken = await adminAuth.createCustomToken(uid, {
      role: staffData.role,
      email: staffData.email
    });

    return NextResponse.json({
      customToken,
      staffData: {
        name: staffData.name || '',
        role: staffData.role,
      },
    });

  } catch (error) {
    console.error('Verify PIN error:', error);
    return NextResponse.json({ error: 'Terjadi kesalahan pada server' }, { status: 500 });
  }
}
