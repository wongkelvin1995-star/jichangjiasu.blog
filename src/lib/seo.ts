// 结构化数据（JSON-LD）构造器。只描述页面上真实存在的内容：
// 不输出 aggregateRating / review 等评分类标记，因为本站不做评分。
import { SITE } from '../consts.ts';

export const abs = (path: string) => new URL(path, SITE.url).href;

const publisher = {
  '@type': 'Organization',
  '@id': `${SITE.url}/#organization`,
  name: SITE.name,
  url: `${SITE.url}/`,
  logo: { '@type': 'ImageObject', url: abs('/logo.png'), width: 512, height: 512 },
};

export function websiteLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE.url}/#website`,
    name: SITE.name,
    alternateName: `${SITE.name} ${SITE.domain}`,
    url: `${SITE.url}/`,
    description: SITE.description,
    inLanguage: SITE.locale,
    publisher: { '@id': `${SITE.url}/#organization` },
    potentialAction: {
      '@type': 'SearchAction',
      target: { '@type': 'EntryPoint', urlTemplate: `${SITE.url}/search/?q={search_term_string}` },
      'query-input': 'required name=search_term_string',
    },
  };
}

export function organizationLd() {
  return { '@context': 'https://schema.org', ...publisher, description: SITE.description };
}

export interface Crumb {
  name: string;
  href: string;
}

export function breadcrumbLd(items: Crumb[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.name,
      item: abs(c.href),
    })),
  };
}

export function articleLd(o: {
  headline: string;
  description: string;
  path: string;
  datePublished: string;
  dateModified: string;
  section?: string;
  keywords?: string[];
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: o.headline,
    description: o.description,
    inLanguage: SITE.locale,
    mainEntityOfPage: { '@type': 'WebPage', '@id': abs(o.path) },
    url: abs(o.path),
    datePublished: o.datePublished,
    dateModified: o.dateModified,
    image: [abs(SITE.ogImage)],
    author: { '@type': 'Organization', name: SITE.editor, url: abs('/about/') },
    publisher,
    ...(o.section ? { articleSection: o.section } : {}),
    ...(o.keywords?.length ? { keywords: o.keywords.join(',') } : {}),
  };
}

export function itemListLd(name: string, items: { name: string; href: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name,
    numberOfItems: items.length,
    itemListElement: items.map((it, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: it.name,
      url: abs(it.href),
    })),
  };
}

export function faqLd(faqs: { q: string; a: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };
}

export function collectionLd(o: { name: string; description: string; path: string }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: o.name,
    description: o.description,
    url: abs(o.path),
    inLanguage: SITE.locale,
    isPartOf: { '@id': `${SITE.url}/#website` },
  };
}
