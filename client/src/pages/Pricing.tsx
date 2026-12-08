import { Pricing as PricingSection } from "../components/Studio";
import Questions from "../components/Questions";

export default function PricingPage({
  onBook,
}: {
  onBook: (roomId?: string) => void;
}) {
  return (
    <>
      <PricingSection onBook={onBook} />
      <Questions />
    </>
  );
}
