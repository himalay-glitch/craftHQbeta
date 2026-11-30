import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

// What opens under a line (a run's steps, a box on the right, a decision's detail) grows open and folds shut instead
// of appearing all at once (Shubham, 27 Nov: "whenever you are clicking something, the opening should be smooth").
// DESIGN.md §3.7: height and fade through framer-motion, in on ease-out, out faster on ease-in. Under reduced motion it
// only fades, 150 ms. Nothing animates on the first paint, so a page that opens with a box already open just shows it.

const EASE_OUT = [0.2, 0, 0, 1] as const;
const EASE_IN = [0.4, 0, 1, 1] as const;

export function Collapse({ open, children, id, className }: { open: boolean; children: ReactNode; id?: string; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          key="open"
          id={id}
          className={className}
          initial={reduce ? { opacity: 0 } : { height: 0, opacity: 0, overflow: "hidden" }}
          animate={
            reduce
              ? { opacity: 1, transition: { duration: 0.15 } }
              : {
                  height: "auto",
                  opacity: 1,
                  // Once open, nothing inside is clipped (a focus ring, a menu's shadow-free edge).
                  transitionEnd: { overflow: "visible" },
                  transition: { height: { duration: 0.26, ease: EASE_OUT }, opacity: { duration: 0.2, delay: 0.05, ease: EASE_OUT } },
                }
          }
          exit={
            reduce
              ? { opacity: 0, transition: { duration: 0.1 } }
              : { height: 0, opacity: 0, overflow: "hidden", transition: { height: { duration: 0.18, ease: EASE_IN }, opacity: { duration: 0.12, ease: EASE_IN } } }
          }
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

const EASE_IN_OUT = [0.4, 0, 0.2, 1] as const;

/**
 * Keeps its height while what's inside changes, then glides to the new one, so what sits below slides instead of
 * jumping (Shubham, 30 Nov: a status change should be smooth, "dont make the jerk"). DESIGN.md §3.7: framer-motion,
 * 300 ms, ease-in-out, since it moves things across the screen; under reduced motion it just changes. Nothing glides on
 * the first paint, or when it comes back from being folded away (hidden, it measures 0, so there's nothing to glide
 * from). It clips only while it glides, so a focus ring isn't cut off the rest of the time.
 */
export function SmoothHeight({ children, className = "" }: { children: ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | "auto">("auto");
  const [glide, setGlide] = useState(false);

  useEffect(() => {
    const el = inner.current;
    if (!el) return;
    let last = 0;
    const observer = new ResizeObserver(() => {
      const next = el.offsetHeight;
      if (next === 0) {
        last = 0;
        return;
      }
      if (next === last) return;
      setGlide(last !== 0);
      last = next;
      setHeight(next);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const clip = (on: boolean) => {
    if (outer.current) outer.current.style.overflow = on ? "hidden" : "";
  };

  return (
    <motion.div
      ref={outer}
      initial={false}
      animate={{ height }}
      transition={glide && !reduce ? { duration: 0.3, ease: EASE_IN_OUT } : { duration: 0 }}
      onAnimationStart={() => clip(true)}
      onAnimationComplete={() => clip(false)}
    >
      <div ref={inner} className={className}>
        {children}
      </div>
    </motion.div>
  );
}
