/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The export is served from a subpath (ealush.com/emoji-picker-react via
  // GitHub Pages project site), so every asset URL must carry the prefix.
  // actions/configure-pages does NOT inject this; it lives here.
  basePath: '/emoji-picker-react',
  // Next 15 removed `next export`; static export is now done via
  // `output: 'export'` so `next build` writes `out/` directly.
  output: 'export',
  // Each route is a directory with an index.html, which every static host
  // (GitHub Pages included) serves directly, and /designs/ can sit beside
  // the thumbnails in public/designs.
  trailingSlash: true,
}

module.exports = nextConfig
