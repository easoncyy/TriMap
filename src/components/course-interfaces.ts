import type { Graph, Lens, KnowledgeNode, Relation } from '../lib/model';

// The host owns navigation, authentication and draft state. Extensions only request navigation.
export type CourseContext = {
  graph: Readonly<Graph>;
  lens: Lens;
  selected?: Readonly<KnowledgeNode>;
  relation?: Readonly<Relation>;
  onLocate: (nodeId: string) => void;
};
export type JourneyProps = CourseContext & {
  journeyId?: string;
  stepId?: string;
  onStep: (journeyId: string, stepId: string) => void;
};
export type LaboratoryProps = CourseContext & { experimentId?: string };
export type VisualProps = { lens: Lens; reducedMotion: boolean };
