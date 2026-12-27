import Sprite from "./_landing/Sprite";
import Effects from "./_landing/Effects";
import Fold from "./_landing/sections/Fold";
import PinNav from "./_landing/sections/PinNav";
import What from "./_landing/sections/What";
import Asks from "./_landing/sections/Asks";
import How from "./_landing/sections/How";
import Dashboard from "./_landing/sections/Dashboard";
import Ask from "./_landing/sections/Ask";
import Walk from "./_landing/sections/Walk";
import Compare from "./_landing/sections/Compare";
import Check from "./_landing/sections/Check";
import Yours from "./_landing/sections/Yours";
import Pricing from "./_landing/sections/Pricing";
import Install from "./_landing/sections/Install";
import Footer from "./_landing/sections/Footer";

export default function Home() {
  return (
    <>
      <Sprite />
      <a className="skip" href="#what">Skip to content</a>
      <main>
        <Fold />
        <PinNav />
        <What />
        <Asks />
        <How />
        <Dashboard />
        <Ask />
        <Walk />
        <Compare />
        <Check />
        <Yours />
        <Pricing />
        <Install />
        <Footer />
      </main>
      <Effects />
    </>
  );
}
