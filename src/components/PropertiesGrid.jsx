import Link from "next/link";
import PropertyCard from "./PropertyCard";

export default function PropertiesGrid({ properties }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-1 md:grid-cols-3 gap-4 px-4">
      {properties.map((property) => (
        <div
          // href={`/properties/${property._id}`}
          key={property._id}
          className="group"
        >
            <PropertyCard property={property} />
        </div>
      ))}
    </div>
  );
}
