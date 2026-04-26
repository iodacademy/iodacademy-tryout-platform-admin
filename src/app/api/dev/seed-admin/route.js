import { NextResponse } from 'next/server';
import { adminAuth, adminDb, initError } from '@/lib/firebaseAdmin';
import { FieldValue } from 'firebase-admin/firestore';

export async function POST(req) {
  try {
    if (!adminAuth || !adminDb) {
      return NextResponse.json({ 
        error: 'Firebase Admin Error', 
        details: initError || 'Initialization failed without specific error.' 
      }, { status: 500 });
    }

    const email = 'rama@iodacademy.id';
    const password = 'AdminIoda2026'; // This is also the access code
    const name = 'Rama';
    const role = 'super_admin';

    let userRecord;
    try {
      // Check if user already exists
      userRecord = await adminAuth.getUserByEmail(email);
      console.log('User already exists in Auth:', userRecord.uid);
    } catch (error) {
      if (error.code === 'auth/user-not-found') {
        // Create new user in Firebase Auth
        userRecord = await adminAuth.createUser({
          email: email,
          password: password,
          displayName: name,
        });
        console.log('Successfully created new user in Auth:', userRecord.uid);
      } else {
        throw error;
      }
    }

    // Set custom claims if needed
    await adminAuth.setCustomUserClaims(userRecord.uid, { role });

    // Create or update Firestore document
    const staffRef = adminDb.collection('staff').doc(userRecord.uid);
    await staffRef.set({
      name: name,
      email: email,
      role: role,
      accessCode: password, // For Phase 1 compatibility and login
      createdAt: FieldValue.serverTimestamp(),
      lastLogin: null,
    }, { merge: true });

    return NextResponse.json({ success: true, message: 'Super Admin seeded successfully', uid: userRecord.uid });
  } catch (error) {
    console.error('Error seeding admin:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
