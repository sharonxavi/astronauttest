import { ACTS } from "@/lib/acts";
import SmoothScroll from "@/components/SmoothScroll";
import Backdrop from "@/components/Backdrop";
import Stage from "@/components/Stage";
import Hud from "@/components/Hud";
import ActSection from "@/components/ActSection";
import Outro from "@/components/Outro";

export default function Home() {
  return (
    <SmoothScroll>
      <Backdrop />
      <Stage />
      <Hud />
      <main className="relative z-10">
        {ACTS.map((act) => (
          <ActSection key={act.id} act={act} />
        ))}
        <Outro />
      </main>
    </SmoothScroll>
  );
}
