import dns from 'node:dns/promises';
import net from 'node:net';
import { NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/apiAuth';

const DEFAULT_ALLOWED_HOSTS = [
  'drive.google.com',
  'googleusercontent.com',
  'firebasestorage.googleapis.com',
  'storage.googleapis.com',
  'iodacademy.id',
];

const MAX_REDIRECTS = 3;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB

function normalizeHostEntry(entry) {
  return entry
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .split('/')[0];
}

function getAllowedHosts() {
  const r2Host = process.env.R2_PUBLIC_HOSTNAME
    ? [normalizeHostEntry(process.env.R2_PUBLIC_HOSTNAME)]
    : [];
  const extra = (process.env.PROXY_IMAGE_ALLOWED_DOMAINS || '')
    .split(',')
    .map(normalizeHostEntry)
    .filter((d) => d && d !== 'r2.dev');
  return [...DEFAULT_ALLOWED_HOSTS, ...r2Host, ...extra];
}

function isAllowedHostname(hostname) {
  const host = hostname.toLowerCase();
  if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    return false;
  }
  if (net.isIP(host) !== 0) {
    return false;
  }
  const allowed = getAllowedHosts();
  return allowed.some((domain) => host === domain || host.endsWith(`.${domain}`));
}

function isPrivateOrReservedIp(ip) {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a >= 224) return true; // Multicast / reserved
    return false;
  }

  if (net.isIPv6(ip)) {
    const normalized = ip.toLowerCase();
    if (normalized === '::' || normalized === '::1') return true;
    if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true; // ULA
    if (normalized.startsWith('fe80:')) return true; // Link-local
    if (normalized.startsWith('::ffff:')) {
      return isPrivateOrReservedIp(normalized.slice(7));
    }
    return false;
  }

  return true;
}

async function validateExternalImageUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('URL tidak valid');
  }

  if (parsed.protocol !== 'https:') {
    throw new Error('Hanya protokol HTTPS yang diizinkan');
  }

  if (parsed.username || parsed.password) {
    throw new Error('Kredensial pada URL tidak diizinkan');
  }

  if (!isAllowedHostname(parsed.hostname)) {
    throw new Error('Domain tidak ada dalam allowlist');
  }

  const records = await dns.lookup(parsed.hostname, { all: true });
  if (!records || records.length === 0) {
    throw new Error('Domain gagal di-resolve');
  }
  for (const record of records) {
    if (isPrivateOrReservedIp(record.address)) {
      throw new Error('Alamat IP privat atau lokal ditolak');
    }
  }

  return parsed;
}

function normalizeGoogleDriveUrl(parsedUrl) {
  if (parsedUrl.hostname.toLowerCase() === 'drive.google.com') {
    const fileIdMatch = parsedUrl.pathname.match(/[-\w]{25,}/) || parsedUrl.search.match(/[-\w]{25,}/);
    if (fileIdMatch) {
      return `https://drive.google.com/uc?export=download&id=${fileIdMatch[0]}`;
    }
  }
  return parsedUrl.toString();
}

export async function GET(request) {
  const { errorResponse } = await requireAdminSession(request);
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const targetUrl = searchParams.get('url');

  if (!targetUrl) {
    return NextResponse.json({ error: 'Parameter url wajib diisi' }, { status: 400 });
  }

  try {
    let parsed = await validateExternalImageUrl(targetUrl);
    let currentUrl = normalizeGoogleDriveUrl(parsed);
    let response;

    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      await validateExternalImageUrl(currentUrl);
      response = await fetch(currentUrl, {
        redirect: 'manual',
        signal: AbortSignal.timeout(10000),
      });

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location || hop === MAX_REDIRECTS) {
          return NextResponse.json({ error: 'Redirect tidak valid atau terlalu banyak' }, { status: 400 });
        }
        currentUrl = new URL(location, currentUrl).toString();
        continue;
      }
      break;
    }

    if (!response || !response.ok) {
      return NextResponse.json(
        { error: `Gagal mengambil gambar: ${response?.statusText || 'Unknown error'}` },
        { status: response?.status || 502 }
      );
    }

    const contentType = response.headers.get('content-type') || '';
    const mediaType = contentType.split(';')[0].trim().toLowerCase();
    if (!mediaType.startsWith('image/') || mediaType === 'image/svg+xml') {
      return NextResponse.json(
        {
          error:
            mediaType === 'image/svg+xml'
              ? 'Tipe gambar SVG tidak diizinkan'
              : 'Respons bukan tipe gambar yang valid',
        },
        { status: 400 }
      );
    }

    const contentLength = Number(response.headers.get('content-length') || 0);
    if (contentLength > MAX_IMAGE_BYTES) {
      return NextResponse.json({ error: 'Ukuran gambar melebihi batas 10 MB' }, { status: 413 });
    }

    const arrayBuffer = await response.arrayBuffer();
    if (arrayBuffer.byteLength > MAX_IMAGE_BYTES) {
      return NextResponse.json({ error: 'Ukuran gambar melebihi batas 10 MB' }, { status: 413 });
    }

    return new NextResponse(Buffer.from(arrayBuffer), {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'private, max-age=86400',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error.message || 'Gagal memproses URL gambar' },
      { status: 400 }
    );
  }
}
