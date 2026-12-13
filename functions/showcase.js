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

export function galleryPhoto(item) {
  if (!item || item.type === 'video' || item.mediaType === 'video') return null;
  const src = safeUrl(item.src);
  if (!src || src.startsWith('#')) return null;
  try {
    if (videoExtension.test(decodeURIComponent(src))) return null;
  } catch {
    return null;
  }
  return { id: item.id, src, title: text(item.title), category: text(item.category), desc: text(item.desc) };
}

export function selectPhoto(items, featuredId) {
  const candidates = items.filter(item => galleryPhoto(item));
  const explicit = candidates.find(item => item.id === featuredId);
  if (explicit) return galleryPhoto(explicit);
  candidates.sort((a, b) => Number(b.featured === true) - Number(a.featured === true) || a.id.localeCompare(b.id));
  return galleryPhoto(candidates[0]);
}

function committeeRole(value) {
  return text(value).trim().toLowerCase().replace(/[-–—]/g, ' ').replace(/\s+/g, ' ');
}

export function selectBoard(items) {
  const order = item => Number.isFinite(Number(item.displayOrder)) ? Number(item.displayOrder) : Infinity;
  const active = items.filter(item => item.active === true && text(item.name).trim())
    .sort((a, b) => order(a) - order(b) || a.id.localeCompare(b.id));

  return ['President', 'Vice President'].flatMap(role => {
    const member = active.find(item => committeeRole(item.role) === role.toLowerCase());
    return member ? [{
      id: member.id,
      name: member.name,
      role,
      image: safeUrl(member.image),
      bio: text(member.bio),
      linkedin: safeUrl(member.linkedin),
      instagram: safeUrl(member.instagram),
      twitter: safeUrl(member.twitter)
    }] : [];
  });
}
