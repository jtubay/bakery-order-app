const imagePrefix = "data:image/jpeg;base64,";
export const maxDesignPhotoLength = 320_000;
export const designPhotoTypes = "image/jpeg,image/png,image/webp";

export function isDesignPhoto(value: unknown): value is string {
  return typeof value === "string"
    && value.length <= maxDesignPhotoLength
    && value.startsWith(imagePrefix)
    && value.slice(imagePrefix.length).startsWith("/9j/")
    && /^[A-Za-z0-9+/]+={0,2}$/.test(value.slice(imagePrefix.length));
}

export async function prepareDesignPhoto(file: File) {
  if (!designPhotoTypes.split(",").includes(file.type) || file.size > 15_000_000) {
    throw new Error("Choose a JPG, PNG, or WebP photo up to 15 MB.");
  }

  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas unavailable");

    for (const maxEdge of [1280, 960, 720, 480]) {
      const scale = Math.min(1, maxEdge / Math.max(image.naturalWidth, image.naturalHeight));
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const photo = canvas.toDataURL("image/jpeg", 0.85);
      if (isDesignPhoto(photo)) return photo;
    }
  } catch {
    throw new Error("Unable to prepare this photo.");
  } finally {
    URL.revokeObjectURL(url);
  }
  throw new Error("Unable to prepare this photo.");
}
