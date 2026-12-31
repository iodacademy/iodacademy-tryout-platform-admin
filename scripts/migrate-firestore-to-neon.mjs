import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

// ---------------------------------------------------------------------------
// Environment & CLI Flags
// ---------------------------------------------------------------------------

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const raw = fs.readFileSync(filePath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

function initFirestoreAdmin() {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  let privateKey = process.env.FIREBASE_PRIVATE_KEY || '';

  if (!projectId || !clientEmail || !privateKey) {
    throw new Error('Missing NEXT_PUBLIC_FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, or FIREBASE_PRIVATE_KEY.');
  }

  if (!privateKey.includes('BEGIN PRIVATE KEY')) {
    privateKey = Buffer.from(privateKey, 'base64').toString('utf8');
  } else {
    privateKey = privateKey.replace(/\\n/g, '\n');
  }

  const app = getApps().length > 0
    ? getApps()[0]
    : initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });

  return { db: getFirestore(app), projectId };
}

// ---------------------------------------------------------------------------
// Normalization Helpers
// ---------------------------------------------------------------------------

function toDate(value, fallback = null) {
  if (value === undefined || value === null || value === '') return fallback;
  if (typeof value?.toDate === 'function') return value.toDate();
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? fallback : value;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? fallback : parsed;
}

function toInt(value, fallback = 0) {
  const num = Number(value);
  return Number.isFinite(num) ? Math.trunc(num) : fallback;
}

function toNullableNumber(value) {
  if (value === undefined || value === null || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function toJson(value, fallback) {
  if (value === undefined || value === null) return JSON.stringify(fallback);
  return JSON.stringify(value);
}

function hashAccessCode(pin) {
  if (!pin || typeof pin !== 'string' || !pin.trim()) return null;
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pin.trim(), salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function deterministicUuid(input) {
  const hex = crypto.createHash('sha256').update(String(input)).digest('hex').slice(0, 32).split('');
  hex[12] = '4';
  hex[16] = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
  const s = hex.join('');
  return `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20, 32)}`;
}

function normalizeStaffRole(role) {
  if (role === 'super_admin' || role === 'admin_lms' || role === 'admin_sales') return role;
  return 'admin_lms';
}

function normalizeTryoutStatus(status) {
  if (status === 'draft' || status === 'online' || status === 'archived') return status;
  if (status === 'published') return 'online';
  return 'draft';
}

function normalizeTxStatus(status, gateway) {
  const normalized = String(status || 'pending').toLowerCase();
  // Expire legacy Midtrans pending transactions before cut-over (Mayar-only)
  if (gateway === 'midtrans' && normalized === 'pending') {
    return 'expired';
  }
  if (['pending', 'settlement', 'failed', 'expired'].includes(normalized)) return normalized;
  if (normalized === 'success' || normalized === 'paid') return 'settlement';
  if (normalized === 'cancel' || normalized === 'deny') return 'failed';
  return 'pending';
}

function normalizeQuestionImages(data) {
  if (Array.isArray(data.images) && data.images.length > 0) {
    return data.images.filter(Boolean);
  }
  const single = data.questionImageUrl || data.imageUrl || data.image || null;
  return single ? [single] : [];
}

function normalizeSessionStatus(status) {
  if (status === 'in_progress' || status === 'finished' || status === 'timeout') return status;
  if (status === 'submitted') return 'finished';
  if (status === 'auto_submitted') return 'timeout';
  return 'in_progress';
}

// ---------------------------------------------------------------------------
// Firestore Snapshot Reader
// ---------------------------------------------------------------------------

async function extractFirestoreData(db) {
  const [
    usersSnap,
    staffSnap,
    categoriesSnap,
    jenisCatSnap,
    subtestTypesSnap,
    tryoutsSnap,
    packagesSnap,
    transactionsSnap,
    eventsSnap,
    announcementsSnap,
    submissionsSnap,
    landingPagesSnap,
    settingsSnap,
  ] = await Promise.all([
    db.collection('users').get(),
    db.collection('staff').get(),
    db.collection('tryoutSettings/master/categories').get(),
    db.collection('tryoutSettings/master/jenisCat').get(),
    db.collection('tryoutSettings/master/subtestTypes').get(),
    db.collection('tryouts').get(),
    db.collection('packages').get(),
    db.collection('transactions').get(),
    db.collection('events').get(),
    db.collection('announcements').get(),
    db.collection('announcement_submissions').get(),
    db.collection('landing_pages').get(),
    db.collection('settings').get(),
  ]);

  // Users & canonical UID mapping
  const docIdToUid = new Map();
  const users = [];
  const seenUids = new Set();

  for (const doc of usersSnap.docs) {
    const d = doc.data() || {};
    const uid = String(d.uid || doc.id);
    docIdToUid.set(doc.id, uid);
    if (seenUids.has(uid)) continue;
    seenUids.add(uid);

    users.push({
      uid,
      human_id: String(d.humanId || doc.id),
      name: String(d.name || 'Peserta'),
      email: String(d.email || `${uid}@placeholder.local`).toLowerCase(),
      photo_url: String(d.photoURL || ''),
      role: String(d.role || 'user'),
      city: String(d.city || ''),
      province: String(d.province || ''),
      institution: String(d.institution || ''),
      tryout_quota: toInt(d.tryoutQuota, 0),
      total_quota_earned: toInt(d.totalQuotaEarned, 0),
      diamond_balance: toInt(d.diamondBalance, 0),
      quota_expiry_date: toDate(d.quotaExpiryDate),
      is_active: d.isActive !== false,
      created_at: toDate(d.createdAt, new Date()),
      updated_at: toDate(d.updatedAt, new Date()),
    });
  }

  // User subcollections
  const quotaTransactions = [];
  const userActiveTryouts = [];
  const eventAccess = [];
  const tryoutSessions = [];

  for (const userDoc of usersSnap.docs) {
    const userUid = docIdToUid.get(userDoc.id);
    const [qTxSnap, activeSnap, evAccessSnap, sessionsSnap] = await Promise.all([
      userDoc.ref.collection('quotaTransactions').get(),
      userDoc.ref.collection('activeTryouts').get(),
      userDoc.ref.collection('eventAccess').get(),
      userDoc.ref.collection('tryoutSessions').get(),
    ]);

    for (const dSnap of qTxSnap.docs) {
      const d = dSnap.data() || {};
      quotaTransactions.push({
        id: deterministicUuid(`quota_tx:${userUid}:${dSnap.id}`),
        user_uid: userUid,
        type: d.type === 'debit' ? 'debit' : 'credit',
        amount: toInt(d.amount, 0),
        balance_before: toInt(d.balanceBefore, 0),
        balance_after: toInt(d.balanceAfter, 0),
        ref_type: ['purchase', 'activation', 'expiration'].includes(d.refType) ? d.refType : 'purchase',
        ref_id: String(d.refId || dSnap.id),
        note: String(d.note || ''),
        created_at: toDate(d.createdAt, new Date()),
      });
    }

    for (const dSnap of activeSnap.docs) {
      const d = dSnap.data() || {};
      userActiveTryouts.push({
        user_uid: userUid,
        tryout_id: String(d.tryoutId || dSnap.id),
        activated_at: toDate(d.activatedAt, new Date()),
        quota_used: toInt(d.quotaUsed, 1),
        attempt_count: toInt(d.attemptCount, 0),
        max_attempts: toInt(d.maxAttempts, 1),
        best_score: toNullableNumber(d.bestScore),
        best_session_id: d.bestSessionId ? String(d.bestSessionId) : null,
        assigned_pakets: Array.isArray(d.assignedPakets) ? d.assignedPakets : [],
        revealed_pakets: Array.isArray(d.revealedPakets) ? d.revealedPakets : [],
      });
    }

    for (const dSnap of evAccessSnap.docs) {
      const d = dSnap.data() || {};
      eventAccess.push({
        user_uid: userUid,
        event_id: String(d.eventId || dSnap.id),
        transaction_id: d.transactionId ? String(d.transactionId) : null,
        activated_at: toDate(d.activatedAt, new Date()),
        expires_at: toDate(d.expiresAt),
        is_expired: Boolean(d.isExpired),
        attempt_count: toInt(d.attemptCount, 0),
        max_attempts: toInt(d.maxAttempts, 1),
        best_score: toNullableNumber(d.bestScore),
      });
    }

    for (const dSnap of sessionsSnap.docs) {
      const d = dSnap.data() || {};
      tryoutSessions.push({
        session_id: String(d.sessionId || dSnap.id),
        user_uid: userUid,
        tryout_id: String(d.tryoutId || ''),
        paket_id: String(d.paketId || ''),
        source_type: d.sourceType === 'event' ? 'event' : 'mandiri',
        source_id: String(d.sourceId || d.tryoutId || ''),
        attempt_number: toInt(d.attemptNumber, 1),
        started_at: toDate(d.startedAt, new Date()),
        finished_at: toDate(d.finishedAt),
        status: normalizeSessionStatus(d.status),
        answers: d.answers || {},
        subtest_scores: d.subtestScores || {},
        subtest_timings: d.subtestTimings || {},
        total_score: toNullableNumber(d.totalScore) ?? 0,
        time_used_seconds: toInt(d.timeUsedSeconds, 0),
        fullscreen_exit_count: toInt(d.fullscreenExitCount, 0),
        current_subtest_index: toInt(d.currentSubtestIndex, 0),
        province: String(d.province || ''),
        updated_at: toDate(d.updatedAt, new Date()),
      });
    }
  }

  // Staff
  const staff = staffSnap.docs.map((doc) => {
    const d = doc.data() || {};
    return {
      uid: doc.id,
      name: String(d.name || 'Staff'),
      email: String(d.email || `${doc.id}@staff.local`).toLowerCase(),
      role: normalizeStaffRole(d.role),
      access_code_hash: hashAccessCode(d.accessCode),
      photo_url: String(d.photoURL || ''),
      last_login: toDate(d.lastLogin),
      is_active: d.isActive !== false,
      created_at: toDate(d.createdAt, new Date()),
      updated_at: toDate(d.updatedAt, new Date()),
    };
  });

  // Master data
  const categories = categoriesSnap.docs.map((doc) => {
    const d = doc.data() || {};
    return {
      id: doc.id,
      name: String(d.name || ''),
      slug: d.slug ? String(d.slug) : null,
      icon_slug: d.iconSlug ? String(d.iconSlug) : null,
      description: d.description ? String(d.description) : null,
      created_at: toDate(d.createdAt, new Date()),
    };
  });

  const jenisCat = jenisCatSnap.docs.map((doc) => {
    const d = doc.data() || {};
    return {
      id: doc.id,
      category_id: d.categoryId ? String(d.categoryId) : null,
      name: String(d.name || ''),
      description: d.description ? String(d.description) : null,
      created_at: toDate(d.createdAt, new Date()),
    };
  });

  const subtestTypes = subtestTypesSnap.docs.map((doc) => {
    const d = doc.data() || {};
    return {
      id: doc.id,
      category_id: d.categoryId ? String(d.categoryId) : null,
      name: String(d.name || ''),
      scoring_type: String(d.scoringType || 'standard'),
      passing_grade: toInt(d.passingGrade, 0),
      duration_minutes: toInt(d.durationMinutes, 0),
      created_at: toDate(d.createdAt, new Date()),
    };
  });

  // Tryouts, pakets, questions (including legacy tryouts/{tryoutId}/questions -> shadow "Paket 1")
  const tryouts = [];
  const pakets = [];
  const questions = [];
  let shadowPaketsCreated = 0;
  let legacyQuestionsCount = 0;

  for (const tDoc of tryoutsSnap.docs) {
    const d = tDoc.data() || {};
    tryouts.push({
      id: tDoc.id,
      title: String(d.title || d.name || 'Tryout'),
      description: d.description ? String(d.description) : null,
      jenis_cat_id: d.jenisCatId ? String(d.jenisCatId) : null,
      category_name: d.categoryName ? String(d.categoryName) : null,
      status: normalizeTryoutStatus(d.status),
      quota_cost: toInt(d.quotaCost, 1),
      max_attempts: toInt(d.maxAttempts, 1),
      cover_image_url: d.coverImageUrl ? String(d.coverImageUrl) : null,
      scoring_config: d.scoringConfig || {},
      metadata: d.metadata || {},
      created_at: toDate(d.createdAt, new Date()),
      updated_at: toDate(d.updatedAt, new Date()),
    });

    const [paketsSnap, legacyQSnap] = await Promise.all([
      tDoc.ref.collection('pakets').get(),
      tDoc.ref.collection('questions').get(),
    ]);

    for (const pDoc of paketsSnap.docs) {
      const pd = pDoc.data() || {};
      pakets.push({
        id: pDoc.id,
        tryout_id: tDoc.id,
        name: String(pd.name || 'Paket'),
        order_index: toInt(pd.orderIndex, 0),
        subtest_type_id: pd.subtestTypeId ? String(pd.subtestTypeId) : null,
        duration_minutes: toInt(pd.durationMinutes, 0),
        created_at: toDate(pd.createdAt, new Date()),
      });

      const qSnap = await pDoc.ref.collection('questions').get();
      for (const qDoc of qSnap.docs) {
        const qd = qDoc.data() || {};
        questions.push({
          id: qDoc.id,
          paket_id: pDoc.id,
          tryout_id: tDoc.id,
          order_index: toInt(qd.orderIndex, 0),
          question_text: String(qd.questionText || qd.question || ''),
          images: normalizeQuestionImages(qd),
          options: Array.isArray(qd.options) ? qd.options : [],
          scoring_type: String(qd.scoringType || 'standard'),
          correct_index: qd.correctIndex !== undefined ? toInt(qd.correctIndex, null) : null,
          weighted_scores: qd.weightedScores ?? null,
          explanation: qd.explanation ? String(qd.explanation) : null,
          explanation_media: qd.explanationMedia || {},
          created_at: toDate(qd.createdAt, new Date()),
        });
      }
    }

    if (!legacyQSnap.empty) {
      const shadowPaketId = `${tDoc.id}__paket_1`;
      shadowPaketsCreated += 1;
      pakets.push({
        id: shadowPaketId,
        tryout_id: tDoc.id,
        name: 'Paket 1',
        order_index: 0,
        subtest_type_id: null,
        duration_minutes: 0,
        created_at: new Date(),
      });

      for (const qDoc of legacyQSnap.docs) {
        legacyQuestionsCount += 1;
        const qd = qDoc.data() || {};
        questions.push({
          id: qDoc.id,
          paket_id: shadowPaketId,
          tryout_id: tDoc.id,
          order_index: toInt(qd.orderIndex, 0),
          question_text: String(qd.questionText || qd.question || ''),
          images: normalizeQuestionImages(qd),
          options: Array.isArray(qd.options) ? qd.options : [],
          scoring_type: String(qd.scoringType || 'standard'),
          correct_index: qd.correctIndex !== undefined ? toInt(qd.correctIndex, null) : null,
          weighted_scores: qd.weightedScores ?? null,
          explanation: qd.explanation ? String(qd.explanation) : null,
          explanation_media: qd.explanationMedia || {},
          created_at: toDate(qd.createdAt, new Date()),
        });
      }
    }
  }

  // Packages
  const packages = packagesSnap.docs.map((doc) => {
    const d = doc.data() || {};
    return {
      id: doc.id,
      name: String(d.name || ''),
      price: toInt(d.price, 0),
      quota_amount: toInt(d.quotaAmount, 1),
      active_period: String(d.activePeriod || '6 Bulan'),
      features: Array.isArray(d.features) ? d.features : [],
      is_active: d.isActive !== false,
      created_at: toDate(d.createdAt, new Date()),
    };
  });

  // Transactions + webhookLog[] -> transaction_webhook_logs
  const transactions = [];
  const transactionWebhookLogs = [];
  let expiredMidtransPending = 0;

  for (const doc of transactionsSnap.docs) {
    const d = doc.data() || {};
    const rawGateway = String(d.gateway || 'mayar').toLowerCase();
    const status = normalizeTxStatus(d.status, rawGateway);
    if (rawGateway === 'midtrans' && String(d.status || '').toLowerCase() === 'pending') {
      expiredMidtransPending += 1;
    }

    const userUid = docIdToUid.get(d.uid) || String(d.uid || '');
    transactions.push({
      order_id: doc.id,
      user_uid: userUid,
      package_id: d.packageId ? String(d.packageId) : null,
      package_name: String(d.packageName || ''),
      user_name: String(d.userName || ''),
      user_email: String(d.userEmail || ''),
      amount: toInt(d.amount, 0),
      quota_amount: toInt(d.quotaAmount, 1),
      active_period: String(d.activePeriod || '6 Bulan'),
      status,
      gateway: 'mayar',
      gateway_mode: d.gatewayMode === 'sandbox' ? 'sandbox' : 'production',
      invoice_url: d.invoiceUrl ? String(d.invoiceUrl) : null,
      mayar_invoice_id: d.mayarInvoiceId ? String(d.mayarInvoiceId) : null,
      mayar_transaction_id: d.mayarTransactionId ? String(d.mayarTransactionId) : null,
      created_at: toDate(d.createdAt, new Date()),
      updated_at: toDate(d.updatedAt, new Date()),
    });

    if (Array.isArray(d.webhookLog)) {
      d.webhookLog.forEach((entry, idx) => {
        transactionWebhookLogs.push({
          id: deterministicUuid(`webhook_log:${doc.id}:${idx}`),
          order_id: doc.id,
          event: String(entry?.event || entry?.status || 'webhook'),
          payload: entry?.payload || entry || {},
          note: String(entry?.note || ''),
          received_at: toDate(entry?.receivedAt || entry?.timestamp, new Date()),
        });
      });
    }
  }

  // Events
  const events = eventsSnap.docs.map((doc) => {
    const d = doc.data() || {};
    return {
      id: doc.id,
      title: String(d.title || d.name || 'Event'),
      tryout_id: d.tryoutId ? String(d.tryoutId) : null,
      category_id: d.categoryId ? String(d.categoryId) : null,
      start_time: toDate(d.startTime),
      end_time: toDate(d.endTime),
      is_active: d.isActive !== false,
      created_at: toDate(d.createdAt, new Date()),
    };
  });

  // Announcements & Submissions
  const announcements = announcementsSnap.docs.map((doc) => {
    const d = doc.data() || {};
    return {
      id: doc.id,
      title: String(d.title || ''),
      content: d.content ? String(d.content) : null,
      start_time: toDate(d.startTime),
      end_time: toDate(d.endTime),
      is_active: d.isActive !== false,
      locations: Array.isArray(d.locations) ? d.locations : [],
      metadata: d.metadata || {},
      created_at: toDate(d.createdAt, new Date()),
      updated_at: toDate(d.updatedAt, new Date()),
    };
  });

  const announcementSubmissions = submissionsSnap.docs.map((doc) => {
    const d = doc.data() || {};
    return {
      id: doc.id,
      announcement_id: String(d.announcementId || ''),
      user_uid: d.uid ? (docIdToUid.get(d.uid) || String(d.uid)) : null,
      payload: d.payload || d,
      created_at: toDate(d.createdAt, new Date()),
    };
  });

  // Landing pages & Settings
  const landingPages = landingPagesSnap.docs.map((doc) => {
    const d = doc.data() || {};
    return {
      id: doc.id,
      slug: d.slug ? String(d.slug) : null,
      title: d.title ? String(d.title) : null,
      config: d,
      updated_at: toDate(d.updatedAt, new Date()),
    };
  });

  const settings = settingsSnap.docs
    .filter((doc) => doc.id !== 'midtrans')
    .map((doc) => {
      const d = doc.data() || {};
      return {
        key: doc.id,
        value: d,
        updated_at: toDate(d.updatedAt, new Date()),
      };
    });

  return {
    meta: {
      shadowPaketsCreated,
      legacyQuestionsCount,
      expiredMidtransPending,
    },
    tables: {
      users,
      staff,
      categories,
      jenis_cat: jenisCat,
      subtest_types: subtestTypes,
      tryouts,
      pakets,
      questions,
      packages,
      transactions,
      transaction_webhook_logs: transactionWebhookLogs,
      quota_transactions: quotaTransactions,
      events,
      user_active_tryouts: userActiveTryouts,
      event_access: eventAccess,
      tryout_sessions: tryoutSessions,
      announcements,
      announcement_submissions: announcementSubmissions,
      landing_pages: landingPages,
      settings,
    },
  };
}

// ---------------------------------------------------------------------------
// Neon PostgreSQL Writer & Verifier
// ---------------------------------------------------------------------------

async function writeToNeon(client, tables) {
  for (const r of tables.users) {
    await client.query(
      `INSERT INTO users (uid, human_id, name, email, photo_url, role, city, province, institution, tryout_quota, total_quota_earned, diamond_balance, quota_expiry_date, is_active, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
       ON CONFLICT (uid) DO UPDATE SET
         name = EXCLUDED.name, email = EXCLUDED.email, tryout_quota = EXCLUDED.tryout_quota,
         total_quota_earned = EXCLUDED.total_quota_earned, diamond_balance = EXCLUDED.diamond_balance,
         quota_expiry_date = EXCLUDED.quota_expiry_date, is_active = EXCLUDED.is_active, updated_at = EXCLUDED.updated_at`,
      [r.uid, r.human_id, r.name, r.email, r.photo_url, r.role, r.city, r.province, r.institution, r.tryout_quota, r.total_quota_earned, r.diamond_balance, r.quota_expiry_date, r.is_active, r.created_at, r.updated_at]
    );
  }

  for (const r of tables.staff) {
    await client.query(
      `INSERT INTO staff (uid, name, email, role, access_code_hash, photo_url, last_login, is_active, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       ON CONFLICT (uid) DO UPDATE SET
         name = EXCLUDED.name, role = EXCLUDED.role, access_code_hash = COALESCE(EXCLUDED.access_code_hash, staff.access_code_hash),
         last_login = EXCLUDED.last_login, is_active = EXCLUDED.is_active, updated_at = EXCLUDED.updated_at`,
      [r.uid, r.name, r.email, r.role, r.access_code_hash, r.photo_url, r.last_login, r.is_active, r.created_at, r.updated_at]
    );
  }

  for (const r of tables.categories) {
    await client.query(
      `INSERT INTO categories (id, name, slug, icon_slug, description, created_at)
       VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, icon_slug = EXCLUDED.icon_slug`,
      [r.id, r.name, r.slug, r.icon_slug, r.description, r.created_at]
    );
  }

  for (const r of tables.jenis_cat) {
    await client.query(
      `INSERT INTO jenis_cat (id, category_id, name, description, created_at)
       VALUES ($1,$2,$3,$4,$5) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name`,
      [r.id, r.category_id, r.name, r.description, r.created_at]
    );
  }

  for (const r of tables.subtest_types) {
    await client.query(
      `INSERT INTO subtest_types (id, category_id, name, scoring_type, passing_grade, duration_minutes, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name`,
      [r.id, r.category_id, r.name, r.scoring_type, r.passing_grade, r.duration_minutes, r.created_at]
    );
  }

  for (const r of tables.tryouts) {
    await client.query(
      `INSERT INTO tryouts (id, title, description, jenis_cat_id, category_name, status, quota_cost, max_attempts, cover_image_url, scoring_config, metadata, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11::jsonb,$12,$13)
       ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, status = EXCLUDED.status, scoring_config = EXCLUDED.scoring_config`,
      [r.id, r.title, r.description, r.jenis_cat_id, r.category_name, r.status, r.quota_cost, r.max_attempts, r.cover_image_url, toJson(r.scoring_config, {}), toJson(r.metadata, {}), r.created_at, r.updated_at]
    );
  }

  for (const r of tables.pakets) {
    await client.query(
      `INSERT INTO pakets (id, tryout_id, name, order_index, subtest_type_id, duration_minutes, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name`,
      [r.id, r.tryout_id, r.name, r.order_index, r.subtest_type_id, r.duration_minutes, r.created_at]
    );
  }

  for (const r of tables.questions) {
    await client.query(
      `INSERT INTO questions (id, paket_id, tryout_id, order_index, question_text, images, options, scoring_type, correct_index, weighted_scores, explanation, explanation_media, created_at)
       VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb,$8,$9,$10::jsonb,$11,$12::jsonb,$13)
       ON CONFLICT (id) DO UPDATE SET question_text = EXCLUDED.question_text, images = EXCLUDED.images, options = EXCLUDED.options`,
      [r.id, r.paket_id, r.tryout_id, r.order_index, r.question_text, toJson(r.images, []), toJson(r.options, []), r.scoring_type, r.correct_index, toJson(r.weighted_scores, null), r.explanation, toJson(r.explanation_media, {}), r.created_at]
    );
  }

  for (const r of tables.packages) {
    await client.query(
      `INSERT INTO packages (id, name, price, quota_amount, active_period, features, is_active, created_at)
       VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7,$8) ON CONFLICT (id) DO UPDATE SET price = EXCLUDED.price, is_active = EXCLUDED.is_active`,
      [r.id, r.name, r.price, r.quota_amount, r.active_period, toJson(r.features, []), r.is_active, r.created_at]
    );
  }

  for (const r of tables.transactions) {
    await client.query(
      `INSERT INTO transactions (order_id, user_uid, package_id, package_name, user_name, user_email, amount, quota_amount, active_period, status, gateway, gateway_mode, invoice_url, mayar_invoice_id, mayar_transaction_id, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
       ON CONFLICT (order_id) DO UPDATE SET status = EXCLUDED.status, updated_at = EXCLUDED.updated_at`,
      [r.order_id, r.user_uid, r.package_id, r.package_name, r.user_name, r.user_email, r.amount, r.quota_amount, r.active_period, r.status, r.gateway, r.gateway_mode, r.invoice_url, r.mayar_invoice_id, r.mayar_transaction_id, r.created_at, r.updated_at]
    );
  }

  for (const r of tables.transaction_webhook_logs) {
    await client.query(
      `INSERT INTO transaction_webhook_logs (id, order_id, event, payload, note, received_at)
       VALUES ($1,$2,$3,$4::jsonb,$5,$6)
       ON CONFLICT (id) DO NOTHING`,
      [r.id, r.order_id, r.event, toJson(r.payload, {}), r.note, r.received_at]
    );
  }

  for (const r of tables.quota_transactions) {
    await client.query(
      `INSERT INTO quota_transactions (id, user_uid, type, amount, balance_before, balance_after, ref_type, ref_id, note, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       ON CONFLICT (id) DO NOTHING`,
      [r.id, r.user_uid, r.type, r.amount, r.balance_before, r.balance_after, r.ref_type, r.ref_id, r.note, r.created_at]
    );
  }

  for (const r of tables.events) {
    await client.query(
      `INSERT INTO events (id, title, tryout_id, category_id, start_time, end_time, is_active, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, is_active = EXCLUDED.is_active`,
      [r.id, r.title, r.tryout_id, r.category_id, r.start_time, r.end_time, r.is_active, r.created_at]
    );
  }

  for (const r of tables.user_active_tryouts) {
    await client.query(
      `INSERT INTO user_active_tryouts (user_uid, tryout_id, activated_at, quota_used, attempt_count, max_attempts, best_score, best_session_id, assigned_pakets, revealed_pakets)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10::jsonb)
       ON CONFLICT (user_uid, tryout_id) DO UPDATE SET attempt_count = EXCLUDED.attempt_count, best_score = EXCLUDED.best_score, revealed_pakets = EXCLUDED.revealed_pakets`,
      [r.user_uid, r.tryout_id, r.activated_at, r.quota_used, r.attempt_count, r.max_attempts, r.best_score, r.best_session_id, toJson(r.assigned_pakets, []), toJson(r.revealed_pakets, [])]
    );
  }

  for (const r of tables.event_access) {
    await client.query(
      `INSERT INTO event_access (user_uid, event_id, transaction_id, activated_at, expires_at, is_expired, attempt_count, max_attempts, best_score)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT (user_uid, event_id) DO UPDATE SET attempt_count = EXCLUDED.attempt_count, best_score = EXCLUDED.best_score`,
      [r.user_uid, r.event_id, r.transaction_id, r.activated_at, r.expires_at, r.is_expired, r.attempt_count, r.max_attempts, r.best_score]
    );
  }

  for (const r of tables.tryout_sessions) {
    await client.query(
      `INSERT INTO tryout_sessions (session_id, user_uid, tryout_id, paket_id, source_type, source_id, attempt_number, started_at, finished_at, status, answers, subtest_scores, subtest_timings, total_score, time_used_seconds, fullscreen_exit_count, current_subtest_index, province, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12::jsonb,$13::jsonb,$14,$15,$16,$17,$18,$19)
       ON CONFLICT (session_id) DO UPDATE SET status = EXCLUDED.status, total_score = EXCLUDED.total_score, updated_at = EXCLUDED.updated_at`,
      [r.session_id, r.user_uid, r.tryout_id, r.paket_id, r.source_type, r.source_id, r.attempt_number, r.started_at, r.finished_at, r.status, toJson(r.answers, {}), toJson(r.subtest_scores, {}), toJson(r.subtest_timings, {}), r.total_score, r.time_used_seconds, r.fullscreen_exit_count, r.current_subtest_index, r.province, r.updated_at]
    );
  }

  for (const r of tables.announcements) {
    await client.query(
      `INSERT INTO announcements (id, title, content, start_time, end_time, is_active, locations, metadata, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb,$9,$10)
       ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, is_active = EXCLUDED.is_active, locations = EXCLUDED.locations`,
      [r.id, r.title, r.content, r.start_time, r.end_time, r.is_active, toJson(r.locations, []), toJson(r.metadata, {}), r.created_at, r.updated_at]
    );
  }

  for (const r of tables.announcement_submissions) {
    await client.query(
      `INSERT INTO announcement_submissions (id, announcement_id, user_uid, payload, created_at)
       VALUES ($1,$2,$3,$4::jsonb,$5) ON CONFLICT (id) DO NOTHING`,
      [r.id, r.announcement_id, r.user_uid, toJson(r.payload, {}), r.created_at]
    );
  }

  for (const r of tables.landing_pages) {
    await client.query(
      `INSERT INTO landing_pages (id, slug, title, config, updated_at)
       VALUES ($1,$2,$3,$4::jsonb,$5) ON CONFLICT (id) DO UPDATE SET config = EXCLUDED.config`,
      [r.id, r.slug, r.title, toJson(r.config, {}), r.updated_at]
    );
  }

  for (const r of tables.settings) {
    await client.query(
      `INSERT INTO settings (key, value, updated_at)
       VALUES ($1,$2::jsonb,$3) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      [r.key, toJson(r.value, {}), r.updated_at]
    );
  }
}

async function verifyCounts(client, tables) {
  const report = [];
  let allMatch = true;

  for (const [tableName, rows] of Object.entries(tables)) {
    const res = await client.query(`SELECT COUNT(*)::int AS count FROM ${tableName}`);
    const neonCount = res.rows[0]?.count ?? 0;
    const firestoreCount = rows.length;
    const matched = neonCount === firestoreCount;
    if (!matched) allMatch = false;
    report.push({ table: tableName, firestoreCount, neonCount, matched });
  }

  return { allMatch, report };
}

// ---------------------------------------------------------------------------
// Main Entrypoint
// ---------------------------------------------------------------------------

async function main() {
  const args = new Set(process.argv.slice(2));
  const isDryRun = args.has('--dry-run');
  const isVerifyOnly = args.has('--verify-only');

  loadEnvFile(path.resolve(process.cwd(), '.env.local'));
  const { db, projectId } = initFirestoreAdmin();

  console.log(`[MIGRATE] Reading Firestore data from project: ${projectId}`);
  const { meta, tables } = await extractFirestoreData(db);

  const summary = Object.fromEntries(
    Object.entries(tables).map(([name, rows]) => [name, rows.length])
  );

  console.log('[MIGRATE] Extraction summary:', JSON.stringify({ projectId, meta, counts: summary }, null, 2));

  if (isDryRun) {
    console.log('[MIGRATE] --dry-run complete. No writes made to Neon.');
    return;
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required unless --dry-run is specified.');
  }

  const { default: pg } = await import('pg');
  const pool = new pg.Pool({
    connectionString: databaseUrl,
    ssl: databaseUrl.includes('localhost') || databaseUrl.includes('127.0.0.1') ? false : { rejectUnauthorized: false },
  });

  const client = await pool.connect();
  try {
    if (!isVerifyOnly) {
      console.log('[MIGRATE] Writing to Neon inside transaction...');
      await client.query('BEGIN');
      await writeToNeon(client, tables);
      await client.query('COMMIT');
      console.log('[MIGRATE] Neon write committed.');
    }

    const verification = await verifyCounts(client, tables);
    console.log('[VERIFY] Row count comparison:', JSON.stringify(verification.report, null, 2));

    if (!verification.allMatch) {
      console.error('[VERIFY] Mismatch detected between Firestore and Neon counts!');
      process.exitCode = 1;
    } else {
      console.log('[VERIFY] All 20 migrated data tables match Firestore counts.');
    }
  } catch (err) {
    if (!isVerifyOnly) {
      await client.query('ROLLBACK').catch(() => {});
    }
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error('[MIGRATE] Fatal error:', err.message);
  process.exit(1);
});
