import Image from "next/image";
import Link from "next/link";

export default function PinNav() {
  return (
    <div className="pin" id="pin" aria-hidden="true" inert>{" "}<nav className="box" aria-label="Main, compact">{" "}<a className="brand" href="#top" aria-label="Persnally, home"><Image loading="eager" src="/design/mark.svg" alt="" width="24" height="24" className="knot" />persnally</a>{" "}<ul><li><a href="#how">How it works</a></li><li><a href="#pricing">Pricing</a></li><li><Link href="/privacy">Privacy</Link></li><li className="keep"><a className="pin-cta" href="#install">Install</a></li></ul>{" "}</nav>{" "}</div>
  );
}
