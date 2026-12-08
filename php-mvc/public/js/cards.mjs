export const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
export const icon = (name, cls = '') =>
  `<svg class="ico ${esc(cls)}" aria-hidden="true"><use href="/icons.svg#${esc(name)}"/></svg>`;
export const group = (v) => esc(v).replace('-', '−');
export const ago = (v) => {
  const m = Math.max(1, Math.floor((Date.now() - new Date(v).getTime()) / 60000));
  return m < 60
    ? `${m} min ago`
    : m < 1440
      ? `${Math.floor(m / 60)} hr ago`
      : `${Math.floor(m / 1440)}d ago`;
};
export const prettyDate = (v) =>
  new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Dhaka',
  }).format(new Date(v));
export const avatar = (d) =>
  d.id <= 4
    ? `<img class="avatar" src="/images/donor-${Number(d.id)}.webp" alt="" width="42" height="42">`
    : `<span class="avatar initials color-${Number(d.id) % 4}">${esc(
        d.name
          .split(' ')
          .map((x) => x[0])
          .slice(0, 2)
          .join(''),
      )}</span>`;
export function donorCard(d) {
  return `<article class="donor-card"><div class="donor-card-head">${avatar(d)}<div class="donor-identity"><h3>${esc(d.name)}</h3><span>${icon('MapPin')}${esc(d.area)}, ${esc(d.district)}</span></div><span class="group-badge">${group(d.bloodGroup)}</span></div><div class="donor-card-foot"><span class="available"><i></i>Available</span><button class="profile-link" data-action="profile" data-id="${Number(d.id)}">View profile${icon('ArrowUpRight')}</button></div></article>`;
}
export function requestCard(r) {
  return `<article class="request-card ${esc(r.urgency.toLowerCase())}"><div class="request-top"><span class="urgency ${esc(r.urgency.toLowerCase())}"><i></i>${esc(r.urgency)}</span><span class="posted-time">${icon('Clock3')}${ago(r.createdAt)}</span></div><div class="request-main"><span class="request-type">${group(r.bloodGroup)}</span><div><h3>${esc(r.hospital)}</h3><span class="location">${icon('MapPin')}${esc(r.area)}, ${esc(r.district)}</span></div></div><div class="request-foot"><span>${icon('Droplet')}${Number(r.units)} ${Number(r.units) === 1 ? 'unit' : 'units'} needed</span><button class="text-link" data-action="request" data-id="${Number(r.id)}">View request${icon('ArrowRight')}</button></div></article>`;
}
export function emptyState(title, copy, action = '', label = '') {
  return `<div class="empty-state">${icon('Search')}<h3>${esc(title)}</h3><p>${esc(copy)}</p>${action ? `<button class="btn btn-secondary" data-action="${esc(action)}">${esc(label)}</button>` : ''}</div>`;
}
