import RoomTours from "../components/RoomTours";

export default function ToursPage({
  onBook,
}: {
  onBook: (roomId?: string) => void;
}) {
  return <RoomTours onBook={onBook} />;
}
