// Makes src/ui/icons.tsx: the few Lucide icons the game uses, as small inline-SVG React components (no lucide-react
// package). Lucide is ISC-licensed (licenses/lucide-ISC.txt). node tools/make-icons.mjs <lucide icons folder>
import fs from 'node:fs';
import path from 'node:path';
const dir = process.argv[2];
const MAP = {
  Compass: 'compass', Clock: 'clock', FileCheck: 'file-check', ShieldAlert: 'shield-exclamation-point', Volume2: 'volume-2',
  VolumeX: 'volume-x', Award: 'award', BookOpen: 'book-open', MapPin: 'map-pin', Plane: 'plane', Search: 'search',
  Building: 'building', Anchor: 'anchor', Store: 'store', Landmark: 'landmark', Sparkles: 'sparkles', CheckCircle2: 'circle-check',
  Copy: 'copy', AlertTriangle: 'triangle-exclamation-point', HelpCircle: 'circle-question-mark', ShieldCheck: 'shield-check',
  Trophy: 'trophy', RotateCcw: 'rotate-ccw', Stamp: 'stamp', Users: 'users', X: 'x', ArrowRight: 'arrow-right',
  FastForward: 'fast-forward', History: 'rotate-ccw-clock', XCircle: 'circle-x', ChevronDown: 'chevron-down', ChevronUp: 'chevron-up',
  FileText: 'file-text', Shield: 'shield', Bookmark: 'bookmark', AlertCircle: 'circle-exclamation-point', CheckCircle: 'circle-check-big',
  Menu: 'menu', Pause: 'pause', Play: 'play', Lightbulb: 'lightbulb', MapIcon: 'map', Eye: 'eye', Lock: 'lock', Info: 'info',
  Home: 'house', PlaneTakeoff: 'plane-takeoff', PlaneLanding: 'plane-landing', NotebookPen: 'notebook-pen', ScrollText: 'scroll-text',
  Gem: 'gem', Crown: 'crown', Sword: 'sword', Library: 'library', Hourglass: 'hourglass', Siren: 'siren', Footprints: 'footprints',
  UserSearch: 'user-search', Send: 'send-horizontal', ArrowLeft: 'arrow-left', Globe: 'globe', ZoomIn: 'zoom-in', Fingerprint: 'scan-face'
};
let out = `// Made by tools/make-icons.mjs from Lucide (ISC licence: licenses/lucide-ISC.txt). Do not edit by hand.
import React from 'react';
type P = { className?: string; style?: React.CSSProperties; 'aria-hidden'?: boolean; title?: string };
const mk = (body: string) => function Icon({ className = 'w-4 h-4', style, title }: P) {
  return <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}
    strokeLinecap="round" strokeLinejoin="round" className={className} style={style} aria-hidden={title ? undefined : true}
    role={title ? 'img' : undefined} dangerouslySetInnerHTML={{ __html: (title ? '<title>' + title + '</title>' : '') + body }} />;
};
`;
for (const [name, file] of Object.entries(MAP)) {
  const f = path.join(dir, file + '.svg');
  if (!fs.existsSync(f)) throw new Error('missing ' + file);
  const body = fs.readFileSync(f, 'utf8').replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/\s*\n\s*/g, '').trim();
  out += `export const ${name} = mk(${JSON.stringify(body)});\n`;
}
fs.writeFileSync(new URL('../src/ui/icons.tsx', import.meta.url), out);
console.log('icons', Object.keys(MAP).length);
