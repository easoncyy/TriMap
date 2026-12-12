import type {
  Catalog,
  Graph,
  JourneyStep,
  KnowledgeNode,
  Relation,
  ResearchRevision,
  Revision,
} from '../../lib/model';
export type { Catalog, KnowledgeNode as StudyNode, Graph as StudyGraph };
export type Media = NonNullable<NonNullable<KnowledgeNode['extension']>['media']>[number];
export type Step = JourneyStep & { heading?: string; prompt?: string };
export type Published = Pick<Revision, 'id' | 'date' | 'reason' | 'changes'>;
export type StudyEdge = Relation & {
  mechanism?: string;
  conditions?: string[];
  limitations?: string[];
  referenceIds?: string[];
  questionIds?: string[];
  experimentIds?: string[];
  nextIds?: string[];
};
export type RecordItem = Published &
  Partial<ResearchRevision> & { nodeIds: string[]; questionIds: string[]; unresolved?: string[] };
