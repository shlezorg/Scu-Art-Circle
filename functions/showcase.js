const videoExtension = /\.(mp4|webm|mov|m4v|ogg)(?:[?#]|$)/i;

function text(value) {
  return typeof value === 'string' ? value : '';
}

export function safeUrl(value) {
  const url = text(value).trim();
  if (!url || /[\\\u0000-\u0020]/.test(url.replaceAll(' ', '%20'))) return '';
  if (/^https:\/\//i.test(url)) {
    try {
      const parsed = new URL(url);
      return parsed.hostname && !parsed.username && !parsed.password ? url : '';
    } catch {
      return '';
    }
  }
  return /^(?:#(?!\/)|\/(?!\/)|ASSETS\/)/.test(url) ? url : '';
}

function galleryPhoto(item) {
  if (!item || item.type === 'video' || item.mediaType === 'video') return null;
  const src = safeUrl(item.src);
  if (!src || src.startsWith('#')) return null;
  try {
    if (videoExtension.test(decodeURIComponent(src))) return null;
  } catch {
    return null;
  }
  return {
    id: item.id,
    src,
    title: text(item.title),
    category: text(item.category),
    desc: text(item.desc),
    size: ['size-tall', 'size-wide'].includes(item.size) ? item.size : ''
  };
}

function displayOrder(item) {
  const value = item.displayOrder;
  return value !== '' && value != null && Number.isFinite(Number(value)) ? Number(value) : Infinity;
}

function inDisplayOrder(first, second) {
  return displayOrder(first) - displayOrder(second) || first.id.localeCompare(second.id, 'en', { numeric: true });
}

export function selectPhotos(items) {
  return [...items].sort(inDisplayOrder).flatMap(item => {
    const photo = galleryPhoto(item);
    return photo ? [photo] : [];
  });
}

export function selectBoard(items) {
  return items
    .filter(item => item.active !== false && text(item.name).trim())
    .sort(inDisplayOrder)
    .map(member => ({
      id: member.id,
      name: member.name,
      role: text(member.role).trim().replace(/^Event Coordinates$/i, 'Event Coordinator'),
      image: safeUrl(member.image),
      bio: text(member.bio),
      linkedin: safeUrl(member.linkedin),
      instagram: safeUrl(member.instagram),
      twitter: safeUrl(member.twitter)
    }));
}
