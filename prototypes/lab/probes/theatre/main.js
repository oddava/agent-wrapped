import { getProject, types } from '@theatre/core';
import { probe, sleep } from '../probe.js';
probe('theatre', async () => {
  // @theatre/core (Apache-2.0) needs state exported from @theatre/studio (AGPL-3.0, dev-only). Minimal empty state:
  const project = getProject('lab-probe', { state: { sheetsById: {}, definitionVersion: '0.4.0', revisionHistory: [] } });
  const sheet = project.sheet('Scene');
  const obj = sheet.object('Box', { x: types.number(5), opacity: types.number(1, { range: [0, 1] }) });
  const ready = await Promise.race([project.ready.then(() => true), sleep(3000).then(() => false)]);
  sheet.sequence.position = 1.25;
  return { note: `ready=${ready}; sequence.position=${sheet.sequence.position}; x=${obj.value.x}` };
});
