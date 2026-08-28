import { ACTS } from "@/lib/acts";
import SmoothScroll from "@/components/SmoothScroll";
import Backdrop from "@/components/Backdrop";
import Stage from "@/components/Stage";
import Hud from "@/components/Hud";
import Reticle from "@/components/Reticle";
import ActSection from "@/components/ActSection";
import Outro from "@/components/Outro";
import Ignition from "@/components/acts/Ignition";
import Ascent from "@/components/acts/Ascent";
import ZeroG from "@/components/acts/ZeroG";
import Unknown from "@/components/acts/Unknown";
import Discovery from "@/components/acts/Discovery";
import ReturnAct from "@/components/acts/Return";

/**
 * Each act owns a different layout family, so no two sections read as the same
 * template: centred manifesto, instrument rail, negative space, editorial
 * prose, full-width quote, sequence list.
 */
const COMPOSITIONS = [Ignition, Ascent, ZeroG, Unknown, Discovery, ReturnAct];

export default function Home() {
  return (
    <SmoothScroll>
      <Backdrop />
      <Stage />
      <Hud />
      <Reticle />
      <main className="relative z-10">
        {ACTS.map((act, i) => {
          const Composition = COMPOSITIONS[i];
          return (
            <ActSection key={act.id} act={act}>
              <Composition />
            </ActSection>
          );
        })}
        <Outro />
      </main>
    </SmoothScroll>
  );
}
