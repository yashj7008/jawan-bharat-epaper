import { createClient } from '@supabase/supabase-js';

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[char]));

export default async function handler(req, res) {
  const id = typeof req.query.id === 'string' ? req.query.id : '';
  if (!/^crop_[0-9]+_[a-z0-9]+$/.test(id)) {
    return res.status(404).send('Image not found');
  }

  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) return res.status(503).send('Preview unavailable');

  try {
    const client = createClient(url, key, { auth: { persistSession: false } });
    const { data, error } = await client.from('newspaper_clips')
      .select('cloudinary_url,page_info').eq('cloudinary_key', id).maybeSingle();
    if (error) return res.status(503).send('Preview unavailable');
    if (!data?.cloudinary_url) return res.status(404).send('Image not found');
    const image = new URL(data.cloudinary_url);
    if (image.protocol !== 'https:' || image.hostname !== 'res.cloudinary.com') {
      return res.status(404).send('Image not found');
    }
    const page = 'https://epaper.jawanbharat.com/cropped/' + encodeURIComponent(id);
    const title = escapeHtml(data.page_info || 'Jawan Bharat ePaper');
    // Fit the entire crop inside a standard social preview without cutting off text.
    const preview = new URL(image.href);
    if (preview.pathname.includes('/image/upload/')) {
      preview.pathname = preview.pathname.replace('/image/upload/', '/image/upload/c_pad,w_1200,h_630,b_white,f_jpg,q_auto/');
    }
    const src = escapeHtml(preview.href);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=300');
    return res.status(200).send(`<!doctype html><html lang="mr"><head>
<title>${title}</title>
<meta property="og:type" content="website">
<meta property="og:title" content="${title}">
<meta property="og:description" content="Jawan Bharat ePaper">
<meta property="og:url" content="${page}">
<meta property="og:image" content="${src}">
<meta property="og:image:secure_url" content="${src}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${title}">
<meta name="twitter:image" content="${src}">
</head><body><img src="${src}" alt="${title}"><script>location.replace("/app-crop/${id}")</script></body></html>`);
  } catch {
    return res.status(503).send('Preview unavailable');
  }
}
