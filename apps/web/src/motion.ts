import { useEffect, useRef } from 'react';

// Progressive enhancement: content is visible even without observers or animation support.
export function useWorkspaceMotion(route: string) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = root.current;
    if (!host) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
    const animations = new Set<Animation>();
    const seen = new WeakSet<Element>();
    let observer: IntersectionObserver | undefined;
    let mutations: MutationObserver | undefined;
    let frame = 0;
    let active: HTMLElement | null = null;
    const selector = '.project-card, .metric-grid > div, .story-grid > .panel, .similar-grid > article, .introduction';

    const animate = (element: Element, frames: Keyframe[], delay = 0, duration = 460) => {
      if (reduced.matches || !element.animate || element.contains(document.activeElement)) return;
      const animation = element.animate(frames, { duration, delay, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' });
      animations.add(animation);
      animation.onfinish = animation.oncancel = () => animations.delete(animation);
    };
    const resetPointer = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      active?.classList.remove('pointer-lit');
      for (const key of ['--pointer-x', '--pointer-y', '--tilt-x', '--tilt-y']) active?.style.removeProperty(key);
      active = null;
    };
    const stop = () => {
      observer?.disconnect();
      mutations?.disconnect();
      for (const animation of animations) animation.cancel();
      animations.clear();
      resetPointer();
    };
    const start = () => {
      stop();
      if (reduced.matches) return;
      // Animate the existing view, rather than remounting it: chat drafts and focus survive.
      animate(host, [{ opacity: .65 }, { opacity: 1 }], 0, 220);
      host.querySelectorAll('.hero-copy > *').forEach((element, index) => {
        animate(element, [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], index * 65, 560);
      });
      if (!('IntersectionObserver' in window)) return;
      observer = new IntersectionObserver(entries => {
        let index = 0;
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          observer?.unobserve(entry.target);
          animate(entry.target, [{ opacity: 0, transform: 'translateY(20px)' }, { opacity: 1, transform: 'none' }], Math.min(index++, 3) * 55);
        }
      }, { threshold: .08 });
      const observe = (element: Element) => {
        const candidates = [...(element.matches(selector) ? [element] : []), ...element.querySelectorAll(selector)];
        for (const candidate of candidates) {
          if (!seen.has(candidate)) { seen.add(candidate); observer?.observe(candidate); }
        }
      };
      observe(host);
      // Only inspect inserted elements; polling text updates never restart an animation.
      mutations = new MutationObserver(records => {
        for (const record of records) for (const node of record.addedNodes) if (node instanceof Element) observe(node);
        if (active && !active.isConnected) resetPointer();
      });
      mutations.observe(host, { childList: true, subtree: true });
    };
    const pointerMove = (event: PointerEvent) => {
      if (reduced.matches || !finePointer.matches || event.pointerType === 'touch') return;
      const target = event.target instanceof Element ? event.target.closest<HTMLElement>('.hero, .project-card') : null;
      if (target !== active) { resetPointer(); active = target; }
      if (!target) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        frame = 0;
        const rect = target.getBoundingClientRect();
        const x = event.clientX - rect.left, y = event.clientY - rect.top;
        target.style.setProperty('--pointer-x', `${x}px`);
        target.style.setProperty('--pointer-y', `${y}px`);
        target.style.setProperty('--tilt-x', `${(0.5 - y / rect.height) * 5}deg`);
        target.style.setProperty('--tilt-y', `${(x / rect.width - 0.5) * 5}deg`);
        target.classList.add('pointer-lit');
      });
    };
    const focusIn = (event: FocusEvent) => {
      // Keyboard focus must never wait for a reveal to finish.
      for (const animation of animations) {
        const target = (animation.effect as KeyframeEffect | null)?.target;
        if (target instanceof Element && event.target instanceof Node && target.contains(event.target)) animation.cancel();
      }
    };
    start();
    reduced.addEventListener('change', start);
    finePointer.addEventListener('change', resetPointer);
    host.addEventListener('pointermove', pointerMove, { passive: true });
    host.addEventListener('pointerleave', resetPointer);
    host.addEventListener('pointercancel', resetPointer);
    host.addEventListener('focusin', focusIn);
    window.addEventListener('scroll', resetPointer, true);
    window.addEventListener('blur', resetPointer);
    return () => {
      stop();
      reduced.removeEventListener('change', start);
      finePointer.removeEventListener('change', resetPointer);
      host.removeEventListener('pointermove', pointerMove);
      host.removeEventListener('pointerleave', resetPointer);
      host.removeEventListener('pointercancel', resetPointer);
      host.removeEventListener('focusin', focusIn);
      window.removeEventListener('scroll', resetPointer, true);
      window.removeEventListener('blur', resetPointer);
    };
  }, [route]);
  return root;
}
