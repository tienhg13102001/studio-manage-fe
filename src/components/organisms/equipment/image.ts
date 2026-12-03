const loadImage = (file: File) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Không đọc được ảnh'));
    };
    img.src = url;
  });

const toJpeg = (img: HTMLImageElement, maxSize: number, quality: number) => {
  const scale = Math.min(1, maxSize / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Trình duyệt không hỗ trợ xử lý ảnh');
  // JPEG không có kênh trong suốt: lót nền trắng cho ảnh PNG
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', quality);
};

/**
 * Thu nhỏ ảnh ở client (chưa có hạ tầng upload): ảnh xem chi tiết ~800px và ảnh nhỏ ~160px,
 * cả hai là JPEG data URL lưu thẳng vào thiết bị.
 */
export const resizeEquipmentImage = async (file: File) => {
  const img = await loadImage(file);
  return { image: toJpeg(img, 800, 0.8), thumbnail: toJpeg(img, 160, 0.75) };
};
