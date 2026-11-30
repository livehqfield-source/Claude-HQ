import { useEffect, useRef, useState } from 'react';
import { touchInput } from '../scene/Player';
import { useHQ } from '../store';

const RADIUS = 52; // px the knob can travel from centre

/** True on phones/tablets (touch as the primary pointer). */
export function useIsTouch() {
  const [touch, setTouch] = useState(
    () => typeof window !== 'undefined' && (window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window),
  );
  useEffect(() => {
    const mq = window.matchMedia('(pointer: coarse)');
    const on = () => setTouch(mq.matches || 'ontouchstart' in window);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return touch;
}

/** On-screen thumbstick for Walk mode on touch screens. Up = away from you on screen. */
export function Joystick() {
  const walkMode = useHQ((s) => s.walkMode);
  const isTouch = useIsTouch();
  const base = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLDivElement>(null);
  const active = useRef<number | null>(null);

  useEffect(() => () => {
    touchInput.x = 0;
    touchInput.y = 0;
  }, []);

  if (!walkMode || !isTouch) return null;

  const update = (clientX: number, clientY: number) => {
    const r = base.current!.getBoundingClientRect();
    let dx = clientX - (r.left + r.width / 2);
    let dy = clientY - (r.top + r.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > RADIUS) {
      dx = (dx / len) * RADIUS;
      dy = (dy / len) * RADIUS;
    }
    knob.current!.style.transform = `translate(${dx}px, ${dy}px)`;
    touchInput.x = dx / RADIUS;
    touchInput.y = -dy / RADIUS;
  };
  const release = () => {
    active.current = null;
    touchInput.x = 0;
    touchInput.y = 0;
    if (knob.current) knob.current.style.transform = 'translate(0px, 0px)';
  };

  return (
    <div
      ref={base}
      className="hq-joystick"
      aria-label="Walk joystick"
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        active.current = e.pointerId;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          /* some browsers refuse capture for synthetic pointers; moves still arrive */
        }
        update(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (active.current === e.pointerId) update(e.clientX, e.clientY);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
    >
      <div ref={knob} className="hq-joystick-knob" />
    </div>
  );
}
