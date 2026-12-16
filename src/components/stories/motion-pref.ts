// Whether this viewer paused the working marks. The "Pause animations" button left the Stories toolbar (16 Dec), so
// nothing pauses them any more except reduced motion, which each picture checks for itself; a choice the old button
// saved in local storage ("crafthq:pause-animations") is no longer read. The pictures still ask here, so one place
// can bring a pause back.

export const usePausedMotion = (): boolean => false;
