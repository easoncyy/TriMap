import { BookOpen, History, ChevronDown } from 'lucide-react';
import type { getEcosystemNavigation } from '../content/ecosystem/navigation';
import type { Visit } from './research/study';

type Archive = ReturnType<typeof getEcosystemNavigation>;

export default function CourseArchive({
  archive,
  onVisit,
}: {
  archive: Archive;
  onVisit: (visit: Visit) => void;
}) {
  const { papers, events, links } = archive;
  return (
    <>
      {!!papers.length && (
        <details>
          <summary>
            <BookOpen size={18} aria-hidden="true" />
            论文导读 · {papers.length} 篇<ChevronDown size={18} aria-hidden="true" />
          </summary>
          {papers.map((p) => (
            <article key={p.key}>
              <h3>{p.method}</h3>
              <p>{p.locator}</p>
              <button onClick={() => onVisit(p.node)}>阅读卡片</button>
              <button onClick={() => onVisit(p.paper)}>论文</button>
              <button onClick={() => onVisit(p.code)}>代码</button>
              <button onClick={() => onVisit(p.evidence)}>证据</button>
              <button onClick={() => onVisit(p.question)}>研究问题</button>
            </article>
          ))}
        </details>
      )}
      {!!events.length && (
        <details>
          <summary>
            <History size={18} aria-hidden="true" />
            技术时间轴 · {events.length} 个事件
            <ChevronDown size={18} aria-hidden="true" />
          </summary>
          {events.map((event) => (
            <article key={event.id}>
              <small>
                <time>{event.date}</time> · {event.track} · {event.review}
              </small>
              <h3>{event.title}</h3>
              <p>{event.detail}</p>
              <button onClick={() => onVisit(event.node)}>定位节点</button>
              {event.references.map((ref) => (
                <button key={ref.id} onClick={() => onVisit(ref)}>
                  {event.dateLocator}
                </button>
              ))}
              {links
                .filter((l) => l.target === event.id)
                .map((link) => (
                  <p key={link.source}>
                    {link.type} · {link.basis}{' '}
                    {link.relation && <button onClick={() => onVisit(link.relation!)}>查看关系镜</button>}
                  </p>
                ))}
            </article>
          ))}
        </details>
      )}
    </>
  );
}
