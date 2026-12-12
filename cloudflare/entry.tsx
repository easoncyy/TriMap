import { Soundtrack } from '../src/components/visual/Soundtrack';
import { mapKeys, needsWorkbench } from '../src/lib/map-link';
import React from 'react';
import { createRoot } from 'react-dom/client';
import Atlas from '../src/components/Atlas';
import ObservatoryHome from '../src/components/visual/ObservatoryHome';
import GalaxyGateway from '../src/components/GalaxyGateway';
import '../src/app/globals.css';
import '../src/app/optical.css';
import '../src/app/typography.css';
import '../src/app/gateway.css';

const params = new URLSearchParams(location.search);
const mapPath = ['/map', '/map/'].includes(location.pathname) || mapKeys.some((key) => params.has(key));
createRoot(document.getElementById('root')!).render(
  <Soundtrack>
    {mapPath && needsWorkbench(params) ? (
      <Atlas />
    ) : !mapPath && params.get('gateway') === 'classic' ? (
      <GalaxyGateway />
    ) : (
      <ObservatoryHome startAtMap={mapPath} />
    )}
  </Soundtrack>,
);
