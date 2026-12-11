// 可选的实测截图：把原始截图放到 public/images/shice/<品牌 slug>.webp（或 .png / .jpg），
// 品牌资料页会自动在「节点测速与实测」一节显示，并使用资料库里的「图片说明」作为 alt 文本。
// 没有图片文件时什么都不显示——本站不使用占位图或示意图冒充实测截图。
import fs from 'node:fs';
import path from 'node:path';

export interface Shot {
  src: string;
  width?: number;
  height?: number;
}

const DIR = path.join(process.cwd(), 'public', 'images', 'shice');

export async function findShot(slug: string): Promise<Shot | null> {
  for (const ext of ['webp', 'png', 'jpg', 'jpeg']) {
    const file = path.join(DIR, `${slug}.${ext}`);
    if (!fs.existsSync(file)) continue;
    const shot: Shot = { src: `/images/shice/${slug}.${ext}` };
    try {
      const sharp = (await import('sharp')).default;
      const meta = await sharp(file).metadata();
      shot.width = meta.width;
      shot.height = meta.height;
    } catch {
      // 读不到尺寸时仍然显示图片，只是不带 width / height
    }
    return shot;
  }
  return null;
}
