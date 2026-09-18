import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatPrice(price: number) {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 0,
  }).format(price).replace('NGN', '₦');
}

export function generateSKU(name: string, category: string) {
  const prefix = category.substring(0, 3).toUpperCase();
  const namePart = name.substring(0, 3).toUpperCase();
  const random = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${namePart}-${random}`;
}

export function formatDate(date: any) {
  if (!date) return 'N/A';
  
  // Handle Firestore Timestamp
  if (typeof date.toDate === 'function') {
    return date.toDate().toLocaleDateString();
  }
  
  // Handle ISO String or Number
  const d = new Date(date);
  return d instanceof Date && !isNaN(d.getTime()) ? d.toLocaleDateString() : 'N/A';
}

export function compressImageToBase64(file: File, maxWidth = 900, maxQuality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      return reject(new Error('Selected file is not an image'));
    }

    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const result = event.target?.result as string;
      if (!result) {
        return reject(new Error('Could not read image data'));
      }

      const img = new Image();
      img.src = result;
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;

          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            // Fallback to uncompressed Base64
            resolve(result);
            return;
          }

          // Fill white background in case of transparent PNG converted to JPEG
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);

          // Compress as JPEG
          const compressedBase64 = canvas.toDataURL('image/jpeg', maxQuality);
          resolve(compressedBase64);
        } catch {
          // If canvas operations fail for any reason, fallback to original data url
          resolve(result);
        }
      };
      img.onerror = () => {
        // Fallback to data url if image object creation has issues
        resolve(result);
      };
    };
    reader.onerror = (err) => {
      reject(err);
    };
  });
}

