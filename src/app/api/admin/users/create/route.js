import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { adminAuth, adminDb, initError } from '@/lib/firebaseAdmin';
import { requireAdminSession } from '@/lib/apiAuth';
import { FieldValue } from 'firebase-admin/firestore';

export async function POST(req) {
  const { errorResponse } = await requireAdminSession(req);
  if (errorResponse) return errorResponse;

  try {
    if (!adminAuth || !adminDb) {
      return NextResponse.json({ 
        error: 'Firebase Admin Error', 
        details: initError || 'Initialization failed' 
      }, { status: 500 });
    }

    const { name, email, city, province, institution, tryoutQuota } = await req.json();

    if (!name || !email) {
      return NextResponse.json({ error: 'Nama dan Email wajib diisi' }, { status: 400 });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const quota = parseInt(tryoutQuota) || 0;

    // 1. Create User in Firebase Authentication with a unique random password
    let userRecord;
    let isNewAuthUser = false;
    try {
      const randomPassword = crypto.randomBytes(18).toString('base64url');
      userRecord = await adminAuth.createUser({
        email: normalizedEmail,
        displayName: name,
        password: randomPassword,
        emailVerified: true,
      });
      isNewAuthUser = true;
    } catch (authError) {
      if (authError.code === 'auth/email-already-exists') {
        // Jika sudah ada di Auth, ambil datanya
        userRecord = await adminAuth.getUserByEmail(normalizedEmail);
      } else {
        throw authError;
      }
    }

    let passwordResetLink = null;
    if (isNewAuthUser) {
      try {
        passwordResetLink = await adminAuth.generatePasswordResetLink(normalizedEmail);
      } catch (linkError) {
        console.warn('Could not generate password reset link:', linkError.message);
      }
    }

    const uid = userRecord.uid;
    
    // 3. Generate Human Readable ID for Firestore Document
    const nameSlug = name.toLowerCase().replace(/[^a-z0-9]/g, '').substring(0, 10);
    const randomSuffix = Math.random().toString(36).substring(2, 5).toUpperCase();
    const humanId = `USR-${nameSlug.toUpperCase()}-${randomSuffix}`;

    // 2. Create User Document in Firestore with Human Readable ID
    const userRef = adminDb.collection('users').doc(humanId);
    
    const userData = {
      uid: uid, // Tetap simpan Auth UID untuk sinkronisasi
      humanId: humanId,
      name,
      email: normalizedEmail,
      city: city || '',
      province: province || '',
      institution: institution || '',
      tryoutQuota: quota,
      totalQuotaEarned: quota,
      photoURL: '',
      role: 'user',
      isActive: true,
      diamondBalance: 0,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };

    await userRef.set(userData);

    return NextResponse.json({ 
      success: true, 
      uid, 
      humanId,
      requiresPasswordReset: isNewAuthUser,
      passwordResetLink,
      message: 'User berhasil dibuat dengan ID: ' + humanId 
    });

  } catch (error) {
    console.error('Create User API Error:', error);
    return NextResponse.json({ 
      error: 'Gagal membuat user', 
      details: error.message 
    }, { status: 500 });
  }
}
