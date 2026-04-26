/**
 * Kompres gambar menggunakan Canvas API
 * @param {File} file - File gambar asli
 * @param {Object} options - Opsi kompresi
 * @returns {Promise<File>} - File gambar yang sudah dikompres
 */
export const compressImage = (file, { maxWidth = 1200, quality = 0.7 } = {}) => {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      return resolve(file); // Bukan gambar, biarkan saja
    }

    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target.result;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        // Hitung dimensi baru
        if (width > maxWidth) {
          height = (height * maxWidth) / width;
          width = maxWidth;
        }

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        // Convert ke Blob
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              return reject(new Error('Gagal kompres gambar'));
            }
            const compressedFile = new File([blob], file.name, {
              type: 'image/webp', // Gunakan format modern
              lastModified: Date.now(),
            });
            
            console.log(`Compressed: ${file.size / 1024}KB -> ${compressedFile.size / 1024}KB`);
            resolve(compressedFile);
          },
          'image/webp',
          quality
        );
      };
      img.onerror = (err) => reject(err);
    };
    reader.onerror = (err) => reject(err);
  });
};
