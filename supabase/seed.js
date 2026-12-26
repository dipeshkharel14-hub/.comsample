// SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node seed.js path/to/index.html   (add --dry to preview)
// Safe to re-run: existing rows are never overwritten.
const html = require('fs').readFileSync(process.argv[2], 'utf8');
const dry = process.argv.includes('--dry');
function arr(n) {
  const s = html.indexOf(`var ${n} = [`);
  if (s < 0) throw new Error('Missing ' + n);
  return Function('return ' + html.slice(html.indexOf('[', s), html.indexOf('];', s) + 1))();
}
const jobs = [
  ['projects', 'projectData', x => ({ name: x.name, url: x.url, description: x.use, image_url: x.img })],
  ['gallery_images', 'photoData', x => ({ collection: 'photography', title: x.title, description: x.desc, alt: x.alt, place: x.place, taken_on: x.date, image_url: x.src })],
  ['gallery_images', 'galleryData', x => ({ collection: 'gallery', title: x.title, description: x.desc, image_url: x.src })],
  ['artworks', 'artData', x => ({ title: x.title, description: x.desc, image_url: x.src })],
  ['certificates', 'certData', x => ({ title: x.title, issuer: x.issuer, description: x.desc, image_url: x.src })],
  ['blog_posts', 'articleData', x => ({ slug: x.slug, title: x.title, excerpt: x.excerpt, link: x.link, cover_url: x.cover, tags: x.tag ? [x.tag] : [] })],
  ['music_tracks', 'musicData', x => ({ title: x.title, artist: x.artist, description: x.desc })],
  // Gated on the live site, so imported as guest-only.
  ['videos', 'vlogData', x => ({ title: x.title, video_url: x.video, thumbnail_url: x.thumb, published_on: x.date }), 'guest'],
  ['written_works', 'bookData', x => ({ title: x.title, description: x.desc, tag: x.tag, cover_url: x.cover, file_url: x.link }), 'guest'],
];
(async () => {
  const db = dry ? null : require('@supabase/supabase-js').createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
  for (const [table, name, map, vis = 'public'] of jobs) {
    const rows = arr(name).map((x, i) => ({ ...map(x), legacy_id: `${name}:${x.slug || x.src || x.url || x.id || x.title}`, sort_order: i, visibility: vis }));
    if (db) {
      const { error } = await db.from(table).upsert(rows, { onConflict: 'legacy_id', ignoreDuplicates: true });
      if (error) throw new Error(`${table}: ${error.message}`);
    }
    console.log(table, name, rows.length, vis);
  }
})().catch(e => { console.error(e.message); process.exit(1); });
