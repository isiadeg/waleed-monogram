import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class WatermarkService {
  constructor() {}

  /**
   * Stacks watermarks on top of the provided image file and returns a new File object.
   * @param file The original clean image File
   * @param watermarkText Text to overlay (defaults to 'MONOGRAM SHOP')
   */
  watermarkImage(file: File, watermarkText: string = 'MONOGRAM SHOP'): Promise<File> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      
      reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
          try {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            
            if (!ctx) {
              reject(new Error('Could not get 2D context for canvas.'));
              return;
            }

            // Set canvas size to match the image dimensions
            canvas.width = img.width;
            canvas.height = img.height;

            // Draw the original image first
            ctx.drawImage(img, 0, 0);

            // Configure watermark text settings
            const size = Math.max(canvas.width, canvas.height);
            const fontSize = Math.max(16, Math.round(size * 0.035)); // Dynamic font size based on image size
            ctx.font = `bold ${fontSize}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';

            // Save state and rotate to draw diagonal watermarks
            ctx.save();
            
            // Draw a repeating grid of watermarks
            const angle = -30 * Math.PI / 180; // 30 degrees tilt
            ctx.rotate(angle);

            // We need to cover a larger area because of the rotation
            const stepX = fontSize * 7;
            const stepY = fontSize * 4;
            const startX = -size * 1.5;
            const endX = size * 1.5;
            const startY = -size * 1.5;
            const endY = size * 1.5;

            for (let x = startX; x < endX; x += stepX) {
              for (let y = startY; y < endY; y += stepY) {
                // Alternating offsets to make it look grid-aligned
                const xOffset = (Math.round(y / stepY) % 2 === 0) ? stepX / 2 : 0;
                const drawX = x + xOffset;

                // Draw drop shadow text for legibility on dark/light colors
                ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
                ctx.fillText(watermarkText, drawX + 1, y + 1);

                // Draw main semi-transparent text
                ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
                ctx.fillText(watermarkText, drawX, y);
              }
            }

            ctx.restore();

            // Convert canvas back to a file
            canvas.toBlob((blob) => {
              if (blob) {
                const watermarkedFile = new File([blob], file.name, {
                  type: 'image/png',
                  lastModified: Date.now()
                });
                resolve(watermarkedFile);
              } else {
                reject(new Error('Canvas to blob conversion failed.'));
              }
            }, 'image/png', 0.9); // High quality PNG
            
          } catch (err) {
            reject(err);
          }
        };

        img.onerror = (err) => reject(err);
        img.src = event.target?.result as string;
      };

      reader.onerror = (err) => reject(err);
      reader.readAsDataURL(file);
    });
  }
}
