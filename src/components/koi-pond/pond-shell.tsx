import Seigaiha from "../ui/Seigaiha";

/*
  The koi pond's frame: water colour, wave pattern and whatever sits on top
  (the signature). It renders straight away with the page, while the living
  pond (fish, water physics, chatter) loads once the page is idle and takes
  its place, same size, so nothing moves.
*/

export const POND_CLASS = "koi-pond keep-colors group/pond dots-b relative mx-2 h-48 w-auto cursor-crosshair overflow-hidden rounded-2xl sm:mx-0 sm:h-64 sm:w-full md:h-80";
export const POND_STYLE = { backgroundColor: "rgb(var(--water))", boxShadow: "inset 0 0 40px rgb(var(--line) / 0.06)" };

export const PondWaves = () => <Seigaiha scale={1.1} fill="rgb(var(--water))" stroke="rgb(var(--line) / 0.07)" />;

export default function PondShell({ children }: { children?: React.ReactNode }) {
  return (
    <div className={POND_CLASS} style={POND_STYLE}>
      <PondWaves />
      {children}
    </div>
  );
}
