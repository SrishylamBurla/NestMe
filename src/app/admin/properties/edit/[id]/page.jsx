"use client";
import { calculatedUnitPrice, propertyFormData } from "@/lib/propertyValidation";

import { useGetMeQuery } from "@/store/services/authApi";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
const MapPicker = dynamic(() => import("@/components/MapPicker"), {ssr:false});
import { useParams, useRouter } from "next/navigation";
import {
  useGetPropertyByIdQuery,
  useUpdatePropertyMutation,
} from "@/store/services/PropertiesApi";
import toast from "react-hot-toast";

const AMENITIES = ["pool", "gym", "parking", "security", "garden", "lift"];
const FACING_OPTIONS = ["East", "West", "North", "South"];
const LISTING_TYPES = ["sale", "rent", "lease"];

export default function EditPropertyPage() {
  const { id } = useParams();
  const router = useRouter();

  const { data: property, isLoading } = useGetPropertyByIdQuery(id);
  const [updateProperty, { isLoading: saving }] = useUpdatePropertyMutation();

  const [form, setForm] = useState(null);

  // ✅ FIX: safe access
  const listingType = form?.listingType || "sale";

  const { data, isLoading: authLoading } = useGetMeQuery();

  const user = data?.user;
  useEffect(() => {
    if (!property) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setForm((prev) => {
      // prevent repeated updates
      if (prev && prev.title === property.title) return prev;

      const p = property;

      return {
        title: p.title || "",
        description: p.description || "",
        propertyType: p.propertyType || "apartment",
        listingStatus:
          p.listingStatus || "available",
        priceLabel: p.priceLabel || "",
        priceValue: p.priceValue || "",
        pricePerSqFt: p.pricePerSqFt || "",
        beds: p.beds ?? 0,
        baths: p.baths ?? 0,
        areaSqFt: p.areaSqFt || "",
        furnishing: p.furnishing || "semi",
        facing: p.facing || "",
        address: p.address || "",
        city: p.city || "",
        state: p.state || "",
        lat: p.location?.lat ?? "",
        lng: p.location?.lng ?? "",
        amenities: p.amenities || [],
        images:
          p.images?.length
            ? p.images.map((img) => img.url)
            : [""],
        listingType: p.listingType || "sale",
      };
    });
  }, [property]);

  if (isLoading || authLoading || !form) return <p className="p-4">Loading property...</p>;
  if (user?.role !== "admin") return <p>Unauthorized</p>;

  const update = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const toggleAmenity = (amenity) => {
    setForm((prev) => ({
      ...prev,
      amenities: prev.amenities.includes(amenity)
        ? prev.amenities.filter((a) => a !== amenity)
        : [...prev.amenities, amenity],
    }));
  };

  const submitHandler = async () => {
    try {
      const data = propertyFormData(form, form.images);
      await updateProperty({id, data}).unwrap();
      alert("Property updated successfully");
      router.push("/admin/properties");
    } catch (error) {
      alert(error?.data?.message || error.message || "Unable to update property");
    }
  };

  return (
    <div className="min-h-screen bg-[#f6f8fb] flex justify-center">
      <div className="w-full max-w-[1100px] flex flex-col">
        {/* HEADER */}
        <div className="sticky top-0 z-50 bg-white border-b">
          <div className="h-16 px-4 flex items-center justify-between">
            <button onClick={() => router.back()}>✕</button>
            <h2 className="font-bold">Edit Property</h2>

            {property?.approvalStatus === "rejected" && (
              <div className="bg-yellow-50 border border-yellow-300 text-yellow-800 p-3 rounded-lg mb-4 text-sm">
                This property was rejected. Please fix the issues and submit
                again.
              </div>
            )}

            <button onClick={submitHandler} disabled={saving}>
              {saving ? "Saving..." : "Update"}
            </button>
          </div>
        </div>

        <div className="flex flex-1">
          {/* FORM */}
          <div className="flex-1 overflow-y-auto">
            <div className="max-w-[720px] mx-auto pb-24">
              {/* ✅ LISTING TYPE */}
              <div className="p-4">
                <div className="flex bg-gray-200 rounded-xl p-1">
                  {LISTING_TYPES.map((t) => (
                    <button
                      key={t}
                      onClick={() => update("listingType", t)} // ✅ FIXED
                      className={`flex-1 py-2 rounded-lg font-bold ${listingType === t ? "bg-white shadow" : "text-gray-500"
                        }`}
                    >
                      {t === "sale"
                        ? "For Sale"
                        : t === "rent"
                          ? "For Rent"
                          : "For Lease"}
                    </button>
                  ))}
                </div>
              </div>

              {/* EVERYTHING ELSE SAME AS YOUR CODE */}

              {/* BASIC INFO */}
              <Section title="Basic Information">
                <Input
                  label="Title *"
                  value={form.title}
                  onChange={(e) => update("title", e.target.value)}
                />
                <Input
                  label="Price Label"
                  placeholder="₹ 1.5 Cr"
                  value={form.priceLabel}
                  onChange={(e) => update("priceLabel", e.target.value)}
                />
                <Input
                  label="Price Value (₹) *"
                  min="0.01"
                  step="0.01"
                  type="number"
                  value={form.priceValue}
                  onChange={(e) => update("priceValue", e.target.value)}
                />
                <Input
                  label="Price / sq.ft (calculated)"
                  placeholder="Enter price and area"
                  value={calculatedUnitPrice(form.priceValue, form.areaSqFt)}
                  readOnly
                />

                <Select
                  label="Property Type"
                  value={form.propertyType}
                  options={["apartment", "villa", "plot", "commercial"]}
                  onChange={(e) => update("propertyType", e.target.value)}
                />
                <Select
                  label="Listing Status"

                  value={
                    form.listingStatus
                  }

                  options={[
                    "available",
                    "sold",
                    "rented"
                  ]}

                  onChange={(e) =>
                    update(
                      "listingStatus",
                      e.target.value
                    )
                  }
                />
              </Section>

              {/* DETAILS */}
              <Section title="Property Details">
                {["apartment", "villa"].includes(form.propertyType) && (
                <Counter
                  label="Bedrooms"
                  value={form.beds}
                  onChange={(v) => update("beds", v)}
                />
                )}
                {form.propertyType !== "plot" && (
                <Counter
                  label="Bathrooms"
                  value={form.baths}
                  onChange={(v) => update("baths", v)}
                />
                )}
                <Input
                  label="Area (sq.ft) *"
                  min="0.01"
                  step="0.01"
                  type="number"
                  value={form.areaSqFt}
                  onChange={(e) => update("areaSqFt", e.target.value)}
                />

                {form.propertyType !== "plot" && (
                <Select
                  label="Furnishing"
                  value={form.furnishing}
                  options={["none", "semi", "full"]}
                  onChange={(e) => update("furnishing", e.target.value)}
                />
                )}

                <Select
                  label="Facing"
                  value={form.facing}
                  options={["", ...FACING_OPTIONS]}
                  onChange={(e) => update("facing", e.target.value)}
                />
              </Section>

              {/* LOCATION */}
              <Section title="Location">
                <Input
                  label="Address"
                  value={form.address}
                  onChange={(e) => update("address", e.target.value)}
                />
                <Input
                  label="City *"
                  value={form.city}
                  onChange={(e) => update("city", e.target.value)}
                />
                <Input
                  label="State *"
                  value={form.state}
                  onChange={(e) => update("state", e.target.value)}
                />
                <div className="grid grid-cols-2 gap-4">
                  <Input
                    label="Latitude"
                    placeholder="17.3850"
                    value={form.lat}
                    onChange={(e) => update("lat", e.target.value)}
                  />
                  <Input
                    label="Longitude"
                    placeholder="78.4867"
                    value={form.lng}
                    onChange={(e) => update("lng", e.target.value)}
                  />
                </div>
              </Section>

              <Section title="Pin Location">
                <MapPicker
                  initialPosition={{lat:form.lat,lng:form.lng}}
                  onSelect={({ lat, lng }) => {
                    update("lat", lat);
                    update("lng", lng);
                  }}
                />

                <div className="grid grid-cols-2 gap-4 mt-4">
                  <Input label="Latitude" value={form.lat} readOnly />
                  <Input label="Longitude" value={form.lng} readOnly />
                </div>
              </Section>

              {/* AMENITIES */}
              <Section title="Amenities">
                <div className="flex flex-wrap gap-2">
                  {AMENITIES.map((a) => (
                    <button
                      key={a}
                      onClick={() => toggleAmenity(a)}
                      className={`px-4 py-2 rounded-full border font-bold ${form.amenities.includes(a)
                        ? "bg-teal-700 text-white"
                        : "bg-white"
                        }`}
                    >
                      {a}
                    </button>
                  ))}
                </div>
              </Section>

              {/* DESCRIPTION */}
              <Section title="Description">
                <textarea
                  className="w-full border rounded-xl p-4 min-h-[120px]"
                  value={form.description}
                  onChange={(e) => update("description", e.target.value)}
                />
              </Section>
              <Section title="Property Images">
                {form.images.map((img, i) => (
                  <Input
                    key={i}
                    label={`Image URL ${i + 1}`}
                    value={img}
                    onChange={(e) => {
                      const arr = [...form.images];
                      arr[i] = e.target.value;
                      update("images", arr);
                    }}
                  />
                ))}

                <button
                  type="button"
                  onClick={() => update("images", [...form.images, ""])}
                  className="text-sm text-blue-600 font-semibold"
                >
                  + Add Another Image
                </button>
              </Section>
            </div>
          </div>

          {/* PREVIEW */}
          <div className="hidden lg:block w-[360px] border-l bg-white">
            <div className="sticky top-16 p-6 space-y-3">
              <h3 className="font-bold">Preview</h3>
              <div className="border rounded-xl p-4">
                <p className="font-semibold">
                  {form.title || "Property Title"}
                </p>
                <p className="text-sm text-gray-500">{form.city}</p>
                <p className="font-bold">{form.priceLabel || "₹0"}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:hidden sticky bottom-0 bg-white border-t p-4">
          <button
            onClick={submitHandler}
            className="w-full h-12 bg-teal-700 text-white rounded-xl font-bold"
          >
            Save Property
          </button>
        </div>

        {/* You can literally paste your AddProperty form JSX here */}
      </div>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div className="px-4 py-4 space-y-4">
      <h3 className="font-bold text-lg">{title}</h3>
      {children}
    </div>
  );
}

function Input({ label, ...props }) {
  return (
    <div className="space-y-1">
      <label className="text-sm font-semibold">{label}</label>
      <input {...props} className="w-full h-12 border rounded-lg px-4" />
    </div>
  );
}

function Select({ label, options, ...props }) {
  return (
    <div className="space-y-1">
      <label className="text-sm font-semibold">{label}</label>
      <select {...props} className="w-full h-12 border rounded-lg px-4">
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </div>
  );
}

function Counter({ label, value, onChange }) {
  return (
    <div className="flex justify-between items-center border-b py-2">
      <span className="font-semibold">{label}</span>
      <div className="flex gap-4">
        <button onClick={() => onChange(Math.max(0, value - 1))}>−</button>
        <span className="font-bold">{value}</span>
        <button onClick={() => onChange(value + 1)}>+</button>
      </div>
    </div>
  );
}
