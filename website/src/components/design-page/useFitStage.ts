import { useEffect } from 'react';

// Below this a 32px emoji cell is under 24px, too small to tap.
const SMALLEST_SCALE = 0.75;

// Demos are drawn at desktop widths. Where one does not fit, scale it down;
// where that would make it unreadable, show only its picker. Nothing is
// touched when the demo already fits, and the example's code is not changed.
export function useFitStage(id: string) {
  useEffect(() => {
    const stage = document.getElementById('design-stage');
    if (!stage) return;
    let frame = 0;
    const resize = new ResizeObserver(() => schedule());

    const fit = () => {
      // A demo may render a <style> beside its host.
      const root = '[data-epr-part="root"]';
      const demo = Array.from(stage.children).find(
        (child): child is HTMLElement =>
          child.matches(root) || !!child.querySelector(root),
      );
      const picker = demo?.matches(root)
        ? demo
        : demo?.querySelector<HTMLElement>(root);
      if (!demo || !picker) return;
      resize.observe(demo);
      resize.observe(picker);

      const style = getComputedStyle(stage);
      const room =
        stage.clientWidth -
        parseFloat(style.paddingLeft) -
        parseFloat(style.paddingRight);
      // Rects are scaled; dividing gets back to the demo's own pixels.
      const measure = () => {
        const outer = demo.getBoundingClientRect();
        // The scale in force, read back: a remembered one goes stale when
        // the demo replaces its element.
        const scale = outer.width / demo.offsetWidth || 1;
        const inner = picker.getBoundingClientRect();
        // A picker or a mock's frame may stick out of the host element.
        // A <style> or a hidden child reports an empty box at the page's
        // origin: it must not count.
        const boxes = [outer, inner].concat(
          Array.from(demo.children, (child) =>
            child.getBoundingClientRect(),
          ).filter((each) => each.width > 1 && each.height > 1),
        );
        const local = (edge: number) => (edge - outer.left) / scale;
        // A frame drawn as a solid ring (a phone bezel) takes room too.
        const ring = Math.max(
          0,
          ...[demo, ...Array.from(demo.children)].map((each) =>
            Number(
              /0px 0px 0px ([\d.]+)px/.exec(
                getComputedStyle(each).boxShadow,
              )?.[1] ?? 0,
            ),
          ),
        );
        const left = Math.min(...boxes.map((each) => local(each.left))) - ring;
        const right =
          Math.max(...boxes.map((each) => local(each.right))) + ring;
        return {
          x: local(inner.left),
          y: (inner.top - outer.top) / scale,
          width: inner.width / scale,
          height: inner.height / scale,
          left,
          whole: Math.max(demo.offsetWidth, right - left),
        };
      };

      // Decide from the demo's own layout, not from the last decision.
      picker.style.removeProperty('max-width');
      let box = measure();
      if (box.whole <= room + 1) {
        demo.removeAttribute('style');
        stage.style.overflow = '';
        return;
      }

      const crop = room / box.whole < SMALLEST_SCALE;
      let next = room / box.whole;
      if (crop) {
        if (box.width * SMALLEST_SCALE > room) {
          picker.style.setProperty(
            'max-width',
            `${Math.floor(room / SMALLEST_SCALE)}px`,
            'important',
          );
          box = measure();
        }
        next = Math.min(1, room / box.width);
      }

      const width = demo.offsetWidth;
      const height = demo.offsetHeight;
      const shown = crop
        ? box
        : { x: box.left, y: 0, width: box.whole, height };
      const scale = next;
      Object.assign(demo.style, {
        alignSelf: 'flex-start',
        transformOrigin: '0 0',
        transform: `translate(${-shown.x * scale}px, ${-shown.y * scale}px) scale(${scale})`,
        marginRight: `${shown.width * scale - width}px`,
        marginBottom: `${shown.height * scale - height}px`,
        clipPath: crop
          ? `inset(${box.y}px ${width - box.x - box.width}px ${height - box.y - box.height}px ${box.x}px)`
          : '',
      });
      stage.style.overflow = 'clip';
    };

    function schedule() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fit);
    }

    // The example is a lazy chunk, and some demos open a picker later.
    const mutations = new MutationObserver(schedule);
    mutations.observe(stage, { childList: true, subtree: true });
    resize.observe(stage);
    // An entrance animation moves boxes without resizing anything.
    stage.addEventListener('animationend', schedule);
    stage.addEventListener('transitionend', schedule);
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      mutations.disconnect();
      resize.disconnect();
      stage.removeEventListener('animationend', schedule);
      stage.removeEventListener('transitionend', schedule);
    };
  }, [id]);
}
