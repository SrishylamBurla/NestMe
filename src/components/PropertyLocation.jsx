import { isValidLocation } from "@/lib/propertyValidation";
export default function PropertyLocation({ location }) {
  if (!isValidLocation(location)) return <p className="p-4 text-sm text-slate-500">Exact property location is not available.</p>;

  return (
    <div>
      <h2 className="text-xl font-semibold mb-4 px-4 pt-4">Location</h2>

      <div className="rounded-b-2xl overflow-hidden border border-slate-200 shadow-sm">
        <iframe
          className="w-full h-[300px] sm:h-[400px] rounded-b-2xl"
          title="Property location map"
          loading="lazy"
          src={`https://www.google.com/maps?q=${location.lat},${location.lng}&output=embed`}
        />
      </div>
    </div>
  );
}