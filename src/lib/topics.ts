// 专题的页面入口：定义在 topic-defs.ts，这里补上绑定资料库的 topicAirports。
import { airports, type Airport } from './airports.ts';
import { pickAirports, type Topic } from './topic-defs.ts';

export * from './topic-defs.ts';

export const topicAirports = (t: Topic): Airport[] => pickAirports(t, airports);
