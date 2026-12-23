import { graspResearch } from './grasp-research';
import { aggregate } from './aggregate';
import type { ContentModule } from './contract';
import { seed } from '../lib/seed';
import baseDomain, { createDomainModule } from './domain/index';
import { withLaboratory } from './ecosystem/index';
import { createCognition } from './cognition/index';
import experiments from './experiments/index';
import journeys from './journeys/index';
import references from './references/index';
import revisions from './revisions/index';

// Bind IDs against the actual registered catalogue before the module factories run.
const cognition = createCognition({
  nodes: baseDomain.nodes,
  references: references.references,
  experiments: experiments.experiments,
});
const domain = createDomainModule([...references.references, ...(cognition.references ?? [])]);
const ecosystem = withLaboratory(experiments.experiments);

export const modules: ContentModule[] = [
  domain,
  ecosystem,
  cognition,
  experiments,
  journeys,
  references,
  revisions,
  graspResearch,
];

export const courseSeed = aggregate(seed, modules);

// Only the new course copy follows the moved tutorial. Legacy samples and snapshots stay intact.
const retired = 'https://docs.ros.org/en/rolling/Tutorials/Demos/Real-Time-Programming.html';
const tutorial = references.references.find((r) => r.id === 'ref-ros-realtime');
if (tutorial) {
  for (const node of courseSeed.nodes) {
    node.sources = node.sources.map((url) => url === retired ? tutorial.url : url);
  }
}
