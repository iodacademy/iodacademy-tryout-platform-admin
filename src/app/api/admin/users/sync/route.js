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

    // 1. Ambil semua email dari koleksi staff untuk pengecekan role
    const staffSnapshot = await adminDb.collection('staff').get();
    const staffEmails = new Set(staffSnapshot.docs.map(doc => doc.data().email?.toLowerCase().trim()));

    // 2. Ambil semua user dari Firebase Authentication
    const listUsersResult = await adminAuth.listUsers(1000); // Maks 1000 user untuk sekali jalan
    const authUsers = listUsersResult.users;

    let createdCount = 0;
    let skippedCount = 0;

    // 3. Iterasi setiap user di Auth
    for (const authUser of authUsers) {
      const email = authUser.email?.toLowerCase().trim();
      if (!email) continue;

      // Jika dia adalah staff, lewati (jangan masukkan ke koleksi users)
      if (staffEmails.has(email)) {
        skippedCount++;
        continue;
      }

      // Cek apakah sudah ada di koleksi users (berdasarkan UID atau Email)
      // Kita cek berdasarkan UID dulu (karena ini yang paling pasti)
      const userDoc = await adminDb.collection('users').doc(authUser.uid).get();
      
      // Jika belum ada di UID, coba cari berdasarkan email (mungkin dia daftar manual dengan ID human-readable)
      if (!userDoc.exists) {
        const emailQuery = await adminDb.collection('users').where('email', '==', email).limit(1).get();
        
        if (emailQuery.empty) {
          // Benar-benar user baru, buatkan dokumennya
          // Gunakan UID auth sebagai ID dokumen jika tidak ada konflik
          await adminDb.collection('users').doc(authUser.uid).set({
            uid: authUser.uid,
            name: authUser.displayName || email.split('@')[0],
            email: email,
            photoURL: authUser.photoURL || '',
            role: 'user',
            city: '',
            province: '',
            institution: '',
            tryoutQuota: 0,
            totalQuotaEarned: 0,
            diamondBalance: 0,
            isActive: true,
            createdAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp(),
          });
          createdCount++;
        } else {
          // Sudah ada dengan email yang sama (mungkin Human-Readable ID), kita update UID-nya saja
          await emailQuery.docs[0].ref.update({
            uid: authUser.uid,
            updatedAt: FieldValue.serverTimestamp(),
          });
          skippedCount++;
        }
      } else {
        skippedCount++;
      }
    }

    return NextResponse.json({ 
      success: true, 
      message: `Sinkronisasi selesai. ${createdCount} user baru ditambahkan, ${skippedCount} user dilewati (sudah ada atau Staff).`,
      stats: { createdCount, skippedCount }
    });

  } catch (error) {
    console.error('Sync Users API Error:', error);
    return NextResponse.json({ 
      error: 'Gagal sinkronisasi user', 
      details: error.message 
    }, { status: 500 });
  }
}
