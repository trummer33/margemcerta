/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: 'standalone',
  async headers() {
    return [{
      source: '/auditoria/publica/:path*',
      headers: [
        {key:'Cache-Control',value:'private, no-store'},
        {key:'Referrer-Policy',value:'no-referrer'},
        {key:'X-Robots-Tag',value:'noindex, nofollow'},
      ],
    }];
  },
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
