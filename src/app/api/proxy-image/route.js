import { NextResponse } from "next/server";

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const targetUrl = searchParams.get('url');

  if (!targetUrl) {
    return new NextResponse("Missing URL parameter", { status: 400 });
  }

  try {
    let fetchUrl = targetUrl;

    // Deteksi dan konversi link Google Drive
    if (targetUrl.includes('drive.google.com')) {
      const fileIdMatch = targetUrl.match(/[-\w]{25,}/);
      if (fileIdMatch) {
        const fileId = fileIdMatch[0];
        // Menggunakan endpoint UC (User Content) milik Google Drive untuk direct download
        fetchUrl = `https://drive.google.com/uc?export=download&id=${fileId}`;
      }
    }

    const response = await fetch(fetchUrl);

    if (!response.ok) {
      console.error(`Gagal mengambil gambar dari: ${fetchUrl}. Status: ${response.status}`);
      return new NextResponse(`Failed to fetch image: ${response.statusText}`, { status: response.status });
    }

    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Meneruskan header Content-Type agar browser tahu ini adalah gambar
    const contentType = response.headers.get('content-type') || 'application/octet-stream';

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        // Tambahkan header CORS agar aman diakses dari admin panel
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'public, max-age=86400'
      },
    });
  } catch (error) {
    console.error("Proxy Image Error:", error);
    return new NextResponse("Internal Server Error fetching image", { status: 500 });
  }
}
