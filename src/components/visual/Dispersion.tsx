import s from './observatory.module.css';
import { useId } from 'react';

const beams = [
  { lens: 'domain', name: '领域地图', x: 755, y: 161, exit: [495, 316], color: '#60dcec' },
  { lens: 'ecology', name: '生态地图', x: 786, y: 350, exit: [512, 350], color: '#b59aff' },
  { lens: 'cognition', name: '认知地图', x: 755, y: 539, exit: [532, 389], color: '#ffbc69' },
] as const;
const facets = [
  ['front', 'M354 125 147 522 610 563Z', ['#c5eaffb0', '#3258794d', '#15283e14', '#87abcf30', '#c8edff94']],
  ['edge', 'M354 125 456 96 690 463 610 563Z', ['#eefaff', '#c7edf657', '#47789c24', '#6f86ab88', '#cdf7ff']],
  [
    'floor',
    'M147 522 267 447 690 463 610 563Z',
    ['#c9edff82', '#94caef13', '#b0d3ef59', '#12263dd6', '#adcbf8ab'],
  ],
  [
    'rim',
    'M354 125 456 96 267 447 147 522Z',
    ['#f6ffffb0', '#8bd5fb59', '#456a9914', '#0c263955', '#5c95ba33'],
  ],
] as const;

export default function Dispersion({ mapPath }: { mapPath: string }) {
  const id = useId().replace(/[^a-z0-9]/gi, '');
  const paint = (key: string) => 'url(#' + id + key + ')';
  return (
    <div className={s['dispersion']} data-visual="">
      <svg viewBox="0 0 900 700" aria-hidden="true" fill="none">
        <defs>
          {facets.map(([key, , colors], i) => (
            <linearGradient
              key={key}
              id={id + key}
              x1="0"
              y1="0"
              x2={i === 2 ? '.12' : '.94'}
              y2={i === 2 ? '1' : '.24'}
            >
              {colors.map((c, j) => (
                <stop key={j} offset={j / 4} stopColor={c} />
              ))}
            </linearGradient>
          ))}
          <linearGradient id={id + 'white'}>
            <stop stopColor="#f9bc62" stopOpacity="0" />
            <stop offset=".65" stopColor="#ffe7b0" />
            <stop offset="1" stopColor="white" />
          </linearGradient>
          <linearGradient id={id + 'rainbow'} x1="0" y1="0" x2=".04" y2="1">
            {['#5bf6ff', '#478dff', '#9763ff', '#f566aa', '#ff8460', '#ffde8c'].map((c, i) => (
              <stop offset={i / 5} stopColor={c} key={i} />
            ))}
          </linearGradient>
          <radialGradient id={id + 'glint'}>
            <stop stopColor="white" />
            <stop offset=".04" stopColor="white" stopOpacity=".98" />
            <stop offset=".16" stopColor="#ffedc9" stopOpacity=".55" />
            <stop offset="1" stopColor="#ffd298" stopOpacity="0" />
          </radialGradient>
          <filter id={id + 'mist'} filterUnits="userSpaceOnUse" x="-40" y="80" width="900" height="540">
            <feGaussianBlur stdDeviation="8" />
          </filter>
          <path id={id + 'ticks'} d="M0 -295V-287" />
          <g id={id + 'spark'}>
            <circle r="42" fill={paint('glint')} />
            <path d="M-58 0 -3 -1 0 -28 1 -1 58 0 1 1 0 28 -2 1Z" fill="white" />
          </g>
        </defs>
        <g transform="translate(406 349)" stroke="#b0d7eb" strokeWidth=".75">
          <circle r="293" strokeOpacity=".29" />
          <circle r="284" strokeOpacity=".34" strokeDasharray="1 4" />
          <circle r="251" strokeOpacity=".17" />
          <path d="M-342 0H342M0 -331V332" strokeDasharray="6 9" opacity=".36" />
          <g opacity=".58">
            {Array.from({ length: 72 }, (_, i) => (
              <use
                key={i}
                href={'#' + id + 'ticks'}
                transform={'rotate(' + 5 * i + ')'}
                opacity={i % 3 ? 0.42 : 1}
              />
            ))}
          </g>
          <ellipse rx="385" ry="112" transform="rotate(-18)" opacity=".28" />
          <ellipse rx="384" ry="115" transform="rotate(-18)" strokeDasharray="1 5" opacity=".5" />
          <path d="M-6 -293H6M-293 -6V6M-6 293H6" stroke="#efd7a8" />
        </g>
        <g stroke="#d8efff" strokeLinejoin="round">
          <path d="M267 447 456 96 690 463Z" fill="#182c444d" strokeOpacity=".5" />
          {facets.map(([key, d], i) => (
            <g key={key}>
              <path d={d} fill={paint(key)} strokeWidth="2" strokeOpacity=".68" />
              <path d={d} transform="translate(1.5 3)" stroke="#5ce4ff" strokeOpacity=".65" />
              <path
                d={d}
                transform="translate(-1 -2)"
                stroke={i === 1 ? '#ffcb83' : '#9eaeff'}
                strokeOpacity=".68"
              />
            </g>
          ))}
          <path d="M354 125 242 470 147 522Z" fill="#85bfe233" stroke="none" />
          <path
            d="M354 125 162 514 185 509Z M147 522 600 553 610 563Z M456 96 674 465 690 463Z"
            fill="#e4faff87"
            stroke="none"
          />
          <path d="M356 137 595 551 164 516Z M451 108 679 461 611 550Z" strokeOpacity=".55" />
          <path d="M282 444 573 495 677 462 612 545 170 519Z" fill="#88c7ff25" strokeOpacity=".32" />
          <path d="M356 128 609 562 547 370Z" fill="#f0fbff42" stroke="none" />
          <path d="M353 127 148 522M357 126 456 96M611 561 689 463" stroke="white" strokeWidth="1.6" />
        </g>
        <g style={{ mixBlendMode: 'screen' }}>
          <path d="M237 350 505 300 566 411Z" fill={paint('rainbow')} opacity=".54" filter={paint('mist')} />
          <path d="M237 350 495 316 532 389Z" fill={paint('rainbow')} opacity=".45" />
          <path d="M238 350 598 552 454 108Z" fill={paint('front')} opacity=".37" />
          <path d="M0 350H237" stroke={paint('white')} strokeWidth="14" filter={paint('mist')} />
          <path d="M0 350H237" stroke={paint('white')} strokeWidth="2.4" />
          <path
            d="M0 350H237"
            stroke={paint('white')}
            pathLength="1"
            className={s['light-trace']}
            strokeWidth="5"
          />
          {beams.map(({ lens, exit: [a, b], x, y, color }) => {
            const ray = 'M237 350L' + a + ' ' + b + ' ' + x + ' ' + y;
            return (
              <g key={lens} stroke={color}>
                <path d={ray} strokeWidth="16" filter={paint('mist')} opacity=".76" />
                <path d={ray} strokeWidth="3.4" opacity=".92" />
                <path d={ray} stroke="white" strokeWidth="1.15" />
                {[-1, 1].map((sign) => (
                  <path
                    key={sign}
                    d={'M237 350L' + a + ' ' + (b + sign * 4) + ' ' + x + ' ' + (y + sign * 10)}
                    strokeOpacity=".45"
                    strokeWidth=".75"
                  />
                ))}
                <path
                  d={ray}
                  stroke="white"
                  pathLength="1"
                  className={s['light-trace'] + ' ' + s['ray-out']}
                  strokeWidth="2"
                />
                <circle cx={x} cy={y} r="10" strokeOpacity=".8" />
                <circle cx={x} cy={y} r="3.5" fill="white" />
                <circle cx={x} cy={y} r="12" filter={paint('mist')} fill={color} opacity=".6" />
                <use
                  href={'#' + id + 'spark'}
                  transform={'translate(' + a + ' ' + b + ') scale(.55)'}
                  stroke="none"
                />
              </g>
            );
          })}
          <use href={'#' + id + 'spark'} transform="translate(237 350) scale(1.6)" />
          <use href={'#' + id + 'spark'} transform="translate(354 125) scale(.68)" />
          <use href={'#' + id + 'spark'} transform="translate(610 563) scale(.62)" />
          <use href={'#' + id + 'spark'} transform="translate(147 522) scale(.42)" />
        </g>
      </svg>
      {beams.map(({ x, y, lens, name, color }) => (
        <a
          key={lens}
          className={s['ray-link']}
          style={{ left: x / 9 + '%', top: y / 7 + '%', color }}
          href={
            mapPath +
            '?atlas=g65&lens=' +
            lens +
            '&focus=' +
            { domain: 'task', ecology: 'lerobot', cognition: 'question' }[lens]
          }
        >
          {name}
        </a>
      ))}
    </div>
  );
}
