export const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

export function safeFileName(value) {
  return String(value)
    .replace(/[^\wа-яёА-ЯЁ\- ]/g, '')
    .trim()
    .replace(/\s+/g, '_') || 'animation';
}
