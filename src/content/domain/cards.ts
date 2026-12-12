import type { SourceKey } from './sources.ts';
import { foundations } from './foundations.ts';
import { perception } from './perception.ts';
import { geometry } from './geometry.ts';
import { manipulation } from './manipulation.ts';
import { multimodal } from './multimodal.ts';
import { infrastructure } from './infrastructure.ts';
import { reliability } from './reliability.ts';

export type Card = {
  title: string;
  en: string;
  level: '入门' | '进阶' | '深入';
  refs: SourceKey[];
  summary: string;
  definition: string;
  why: string;
  input: string;
  output: string;
  io: string;
  principle: string;
  methods: string;
  use: string;
  failure: string;
  limits: string;
  evaluation: string;
  question: string;
};

export const cards = {
  ...foundations,
  ...perception,
  ...geometry,
  ...manipulation,
  ...multimodal,
  ...infrastructure,
  ...reliability,
};
export type DomainId = keyof typeof cards;
export const domainIds = Object.keys(cards) as DomainId[];
export const isDomain = (id: string): id is DomainId => Object.hasOwn(cards, id);
