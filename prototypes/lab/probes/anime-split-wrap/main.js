import { splitText } from 'animejs';
import { probe } from '../probe.js';
probe('anime-split-wrap', async () => {
  const p = document.createElement('p'); p.textContent = 'MASKED LINE'; document.body.append(p);
  const s = splitText(p, { chars: { wrap: 'clip' } });
  const wrapper = s.chars[0].parentElement;
  return { note: `wrapper overflow computed = ${getComputedStyle(wrapper).overflow} (expected clip if style attr applied)` };
});
