import LiveRooms from "./LiveRooms";
import "./Rooms.css";

export default function RoomsPage({ onBook }: { onBook: (roomId?: string) => void }) {
  return <LiveRooms onBook={onBook} />;
}

