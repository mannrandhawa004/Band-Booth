import RoomsSection from "../components/Rooms";

export default function RoomsPage({
  onBook,
  onPhoto,
}: {
  onBook: (roomId?: string) => void;
  onPhoto: (index: number) => void;
}) {
  return <RoomsSection onBook={onBook} onPhoto={onPhoto} />;
}
