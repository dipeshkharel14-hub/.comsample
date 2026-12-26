(async () => {
  const c = window.SB_CONFIG;
  if (!window.supabase || !c || c.url.includes('YOUR-')) {
    const a = document.createElement('a'); a.href = 'admin.html'; a.textContent = '🔒 Sign in';
    a.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:9999;padding:8px 14px;border-radius:20px;background:#111;color:#fff';
    document.body.appendChild(a); return;
  }
  const db = supabase.createClient(c.url, c.key);
  const { data: { session } } = await db.auth.getSession();
  let role = null;
  if (session) role = (await db.from('user_roles').select('role').maybeSingle()).data?.role;

  const b = document.createElement('button');
  b.textContent = role ? `Sign out (${role})` : '🔒 Sign in';
  b.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:9999;padding:8px 14px;border-radius:20px;border:1px solid #888;background:#111;color:#fff';
  b.onclick = async () => { if (role) { await db.auth.signOut(); location.reload(); } else location.href = 'admin.html'; };
  document.body.appendChild(b);

  const sign = async v => v?.startsWith('private:')
    ? (await db.storage.from('private-media').createSignedUrl(v.slice(8), 3600)).data?.signedUrl || '' : v || '';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, m => `&#${m.charCodeAt(0)};`);
  async function load(table, arr, map, after, collection) {
    let q = db.from(table).select('*').order('sort_order');
    if (collection) q = q.eq('collection', collection);
    const { data } = await q;
    if (!data?.length || !arr) return;
    const items = await Promise.all(data.map(async r => {
      for (const k in r) r[k] ??= '';
      for (const k in r) if (k.endsWith('_url') && k !== 'verify_url') r[k] = await sign(r[k]);
      return map(r);
    }));
    arr.splice(0, arr.length, ...items);
    try { after?.(); } catch (e) { console.warn(table, e); }
  }
  const cards = (id, arr, ds) => () => {
    document.getElementById(id).innerHTML = arr.map((d, i) =>
      `<div class="art-card" onclick="openLightbox(${i}${ds})"><div class="art-thumb"><img src="${esc(d.src)}" alt="${esc(d.title)}" loading="lazy"><div class="art-thumb-zoom"><span>🔍</span></div></div></div>`).join('');
  };
  const img = r => ({ src: r.image_url, title: r.title || '', desc: r.description || '' });

  await load('projects', window.projectData, r => ({ name: r.name, url: r.url, use: r.description, img: r.image_url }), window.renderProjects);
  await load('artworks', window.artData, img, cards('art-grid', window.artData, ''));
  await load('gallery_images', window.galleryData, img, cards('gallery-grid', window.galleryData, ",'gallery'"), 'gallery');
  await load('gallery_images', window.photoData, r => ({ ...img(r), alt: r.alt || r.title, place: r.place, date: r.taken_on }), window.renderPhotos, 'photography');
  await load('certificates', window.certData, r => ({ ...img(r), issuer: r.issuer }), window.renderCerts);
  await load('written_works', window.bookData, r => ({ title: r.title, desc: r.description, tag: r.tag, cover: r.cover_url, link: r.file_url }), window.renderBooks);
  await load('videos', window.vlogData, r => ({ title: r.title, video: r.video_url, thumb: r.thumbnail_url, date: r.published_on }), () => {
    document.getElementById('vlog-grid').innerHTML = window.vlogData.map((v, i) =>
      `<div class="vlog-card"><div class="vlog-thumb-wrap" onclick="requestVlogAccess(${i})">${v.thumb ? `<img src="${esc(v.thumb)}" style="width:100%">` : '<div class="vlog-cs-thumb">🎬</div>'}</div><p>${esc(v.title)}</p></div>`).join('');
  });

  // Replacements saved in the admin Page editor.
  const { data: edits } = await db.from('website_settings').select('key,value');
  for (const { key, value } of edits || []) {
    const n = key.indexOf(':'), kind = key.slice(0, n), old = key.slice(n + 1), v = String(value);
    if (/^\s*javascript:/i.test(v)) continue;
    if (kind === 'text') document.querySelectorAll('h1,h2,h3,p').forEach(e => { if (!e.children.length && e.textContent.trim() === old) e.textContent = v; });
    else document.querySelectorAll(`[${kind}]`).forEach(e => { if (e.getAttribute(kind) === old) e.setAttribute(kind, v); });
  }

  // Locks: a signed-in guest or admin skips them; everyone else is sent to sign in.
  window.requestVlogAccess = i => role ? openVlogPlayer(window.vlogData[i]) : (location.href = 'admin.html');
  window.requestBookAccess = i => {
    if (!role) return (location.href = 'admin.html');
    const l = window.bookData[i || 0]?.link; if (l) window.open(l, '_blank', 'noopener');
  };
})();
