// Drawings from the Orrery Engine (engine/style.mjs writes ./engine/<scene>-draw.svg): hidden-line, coloured by the
// page's --o-* variables, drawing themselves on (still under prefers-reduced-motion). Static files from this repo.
import mark from './engine/mark-draw.svg?raw';

const DRAWINGS = { mark } as const;

export function EngineDraw({ scene, className }: { scene: keyof typeof DRAWINGS; className?: string }) {
  return <div className={`o-engine-wrap${className ? ` ${className}` : ''}`} dangerouslySetInnerHTML={{ __html: DRAWINGS[scene] }} />;
}
