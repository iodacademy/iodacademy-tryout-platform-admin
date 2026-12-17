import { NextResponse } from 'next/server';
import { adminDb, initError } from '@/lib/firebaseAdmin';
import { requireDevAccess } from '@/lib/apiAuth';
import { FieldValue } from 'firebase-admin/firestore';

export async function POST(req) {
  const denied = requireDevAccess(req);
  if (denied) return denied;

  try {
    if (!adminDb) {
      return NextResponse.json({ 
        error: 'Firebase Admin Error', 
        details: initError || 'Initialization failed.' 
      }, { status: 500 });
    }

    const testUsers = [
      {
        email: 'budi.santoso@gmail.com',
        name: 'Budi Santoso',
        institution: 'Kopdes Sukamaju',
        tryoutQuota: 10,
        totalQuotaEarned: 10,
        isActive: true,
      },
      {
        email: 'andi.hermawan@gmail.com',
        name: 'Andi Hermawan',
        institution: 'Kopdes Maju Jaya',
        tryoutQuota: 5,
        totalQuotaEarned: 5,
        isActive: true,
      },
      // Tambahkan email Anda sendiri di sini jika ingin testing Google Login
      {
        email: 'admin@iodacademy.id',
        name: 'Admin Tester',
        institution: 'IODA Academy',
        tryoutQuota: 99,
        totalQuotaEarned: 99,
        isActive: true,
      }
    ];

    const batch = adminDb.batch();

    for (const user of testUsers) {
      // Kita gunakan email sebagai ID dokumen sementara jika UID belum diketahui
      // Namun userService di User app akan mencari berdasarkan email dulu jika login manual, 
      // atau membuat dokumen baru dengan UID jika Google Login.
      // Untuk "isEmailRegisteredInFirestore" agar lolos, email harus ada di field 'email'.
      
      const userRef = adminDb.collection('users').doc(); // Auto ID
      batch.set(userRef, {
        ...user,
        role: 'user',
        city: 'Jakarta',
        province: 'DKI Jakarta',
        diamondBalance: 0,
        createdAt: FieldValue.serverTimestamp(),
      });
    }

    await batch.commit();

    return NextResponse.json({ 
      success: true, 
      message: `${testUsers.length} users seeded successfully.` 
    });
  } catch (error) {
    console.error('Error seeding users:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
