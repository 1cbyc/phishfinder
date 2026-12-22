import type { ReactNode } from "react";
import type { Tone } from "@/lib/analysis";
import Bobber from "./Bobber";

// Taller than it shows, so the back wave can sit higher without leaving a gap.
const WAVE = `M0 40V12${"q60 -14 120 0t120 0".repeat(18)}V40Z`;

function Wave({ className }: { className: string }) {
  return (
    <svg className={`wave ${className}`} viewBox="0 0 4320 40" aria-hidden="true">
      <path d={WAVE} />
    </svg>
  );
}

function Float() {
  return (
    <div className="float">
      <Bobber className="w-full" />
    </div>
  );
}

interface SceneProps {
  sky: ReactNode;
  children: ReactNode;
  tone?: Tone;
  busy?: boolean;
}

/** Every page is one scene: sky above, and water below that takes the colour of the verdict. */
export default function Scene({ sky, children, tone = "idle", busy }: SceneProps) {
  return (
    <div className="scene" data-tone={tone} data-busy={busy || undefined}>
      <div className="sky">{sky}</div>

      <main className="water">
        <div className="surface" aria-hidden="true">
          <Wave className="wave-back" />
          <Float />
          <Wave className="wave-front" />
        </div>
        <div className="depth" aria-hidden="true">
          <Float />
        </div>

        <div className="relative z-10 flow-root">{children}</div>
      </main>
    </div>
  );
}
