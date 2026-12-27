import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: "https://persnally.com",
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: "https://persnally.com/privacy",
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];
}
