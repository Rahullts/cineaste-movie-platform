/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "image.tmdb.org",
        pathname: "/t/p/**",
      },
      {
        protocol: "https",
        hostname: "wsrv.nl",
      },
      {
        protocol: "https",
        hostname: "images.weserv.nl",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Permissions-Policy",
            value: "microphone=(self)",
          },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/watched",
        destination: "/library?tab=watched",
        permanent: false,
      },
      {
        source: "/favorites",
        destination: "/library?tab=favorites",
        permanent: false,
      },
      {
        source: "/collections",
        destination: "/library?tab=collections",
        permanent: false,
      },
      {
        source: "/import",
        destination: "/library?tab=import",
        permanent: false,
      },
      {
        source: "/timeline",
        destination: "/activity?tab=timeline",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
