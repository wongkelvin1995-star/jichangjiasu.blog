import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// 原创文章集合。文件名即 slug，网址为 /<category>/<slug>/。
const articles = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/articles' }),
  schema: z.object({
    title: z.string().min(8).max(45),
    description: z.string().min(60).max(160),
    category: z.enum(['vpn-zhishi', 'kehuduan', 'xuangou']),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    keywords: z.array(z.string()).min(2),
    /** 栏目内排序，数字小的在前 */
    order: z.number().default(100),
    /** 文章开头的「本文要点」 */
    points: z.array(z.string()).min(2).max(5),
    faq: z.array(z.object({ q: z.string(), a: z.string() })).default([]),
    /** 文末「相关专题」，填专题 slug */
    topics: z.array(z.string()).default([]),
  }),
});

export const collections = { articles };
