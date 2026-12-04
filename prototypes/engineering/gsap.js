import { gsap } from 'gsap';

export function tracks(nodes) {
  const timeline = gsap.timeline({ paused: true }).fromTo(nodes, { x: 0, opacity: 1 }, { x: 90, opacity: .6, ease: 'none', duration: 1 });
  return [{ set time(t) { timeline.time(t, true); } }];
}
