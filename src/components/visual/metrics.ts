import type { Graph } from '../../lib/model';

export type ObservatoryCounts = { nodes: number; relations: number; papers: number; experiments: number };

// Pre-catalogue cards carry plain source links. Count identifiable papers only.
export function publication(raw: string) {
  if (!/^https?:\/\//i.test(raw)) return;
  try {
    const { hostname, pathname } = new URL(raw);
    if (hostname === 'arxiv.org')
      return pathname.match(/^\/(?:abs|pdf)\/(\d+\.\d+)(?:v\d+)?(?:\.pdf)?$/)?.[1];
    if (
      hostname === 'proceedings.mlr.press' ||
      hostname === 'doi.org' ||
      (hostname === 'www-cvr.ai.uiuc.edu' && pathname.endsWith('/ChaHut06.pdf'))
    )
      return hostname + pathname;
  } catch {
    /* A free-form source may be a note. */
  }
}

export function countPublished({ nodes, relations, research }: Readonly<Graph>): ObservatoryCounts {
  const papers = research?.references.length
    ? research.references.filter((r) => r.type === 'paper').length
    : new Set(nodes.flatMap((n) => n.sources.map(publication)).filter(Boolean)).size;
  const experiments =
    research?.experiments.filter((e) => e.state === 'completed' && e.results.length > 0).length ?? 0;
  return { nodes: nodes.length, relations: relations.length, papers, experiments };
}
