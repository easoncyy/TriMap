import { aggregate } from './aggregate';
import type { ContentModule } from './contract';
import { seed } from '../lib/seed';
import domain from './domain/index';
import ecosystem from './ecosystem/index';
import cognition from './cognition/index';
import experiments from './experiments/index';
import journeys from './journeys/index';
import references from './references/index';
import revisions from './revisions/index';

export const modules: ContentModule[] = [
  domain,
  ecosystem,
  cognition,
  experiments,
  journeys,
  references,
  revisions,
];

export const courseSeed = aggregate(seed, modules);
