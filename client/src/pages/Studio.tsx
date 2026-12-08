import { Gallery, Studio as StudioSection } from "../components/Studio";

export default function StudioPage({
  onPhoto,
}: {
  onPhoto: (index: number) => void;
}) {
  return (
    <>
      <StudioSection onPhoto={onPhoto} />
      <Gallery onPhoto={onPhoto} />
    </>
  );
}
