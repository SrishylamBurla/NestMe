"use client";
import { calculatedUnitPrice, validatePropertyForm } from "@/lib/propertyValidation";

import { useRef, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { useAuth } from "@/hooks/useAuth";
import { isListingDraftDirty } from "@/lib/listingNavigation";
import { useRouter } from "next/navigation";
import { useAddPropertyMutation, useGetListingAccessQuery } from "@/store/services/PropertiesApi";
import Image from "next/image";
// import MapPicker from "@/components/MapPicker";
import dynamic from "next/dynamic";

const AMENITIES = ["pool", "gym", "parking", "security", "garden", "lift"];
const FACING_OPTIONS = ["East", "West", "North", "South", "North-East", "North-West", "South-East", "South-West"];

const MapPicker = dynamic(
  () => import("@/components/MapPicker"),
  {
    ssr: false,
  }
);

const INITIAL_FORM = {
    title: "",
    description: "",

    propertyType: "apartment",

    priceLabel: "",
    priceValue: "",
    pricePerSqFt: "",

    beds: 2,
    baths: 2,
    areaSqFt: "",

    furnishing: "semi",
    facing: "",

    address: "",
    city: "",
    state: "",

    lat: "",
    lng: "",

    listingStatus: "available",

    amenities: [],

};

export default function AddPropertyPage() {
  const router = useRouter();
  const [addProperty, { isLoading }] = useAddPropertyMutation();

  const [listingType, setListingType] = useState("sale");
  const [imageFiles, setImageFiles] = useState([]);

  const [form, setForm] = useState(INITIAL_FORM);
  const [error, setError] = useState("");
  const discardDialog = useRef(null);
  const leaving = useRef(false);
  const submitting = useRef(false);
  const { user, isLoading: authLoading, isError: authError, refetch: retryAuth } = useAuth();
  const { currentData: access, isError: accessError, refetch: retryAccess } = useGetListingAccessQuery(user?._id, {
    skip: !user?._id,
    refetchOnMountOrArgChange: true,
  });

  const dirty = isListingDraftDirty(form, INITIAL_FORM, listingType, imageFiles.length);
  const canPost = !!user && !authError && !accessError && access?.canPost === true;

  function leavePage() {
    if (leaving.current || submitting.current) return;
    leaving.current = true;
    router.replace("/");
  }

  function requestClose() {
    if (leaving.current || submitting.current) return;
    if (!dirty) leavePage();
    else if (!discardDialog.current?.open) discardDialog.current?.showModal();
  }

  /* ------------------ */
  /* HELPERS */
  /* ------------------ */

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
    if (!canPost || submitting.current || leaving.current) return;
    setError("");
    if (!form.title || !form.priceValue || !form.city) {
      setError("Title, price and city are required.");
      return;
    }

    let validated;
    try { validated = validatePropertyForm({...form, listingType}); } catch (error) { setError(error.message); return; }
    const formData = new FormData();

    // Text fields
    const fields = {...form, ...validated, ...validated.location};
    delete fields.location;
    Object.keys(fields).forEach((key) => {
      if (key === "amenities") {
        form.amenities.forEach((a) => formData.append("amenities[]", a));
      } else {
        formData.append(key, fields[key]);
      }
    });


    // Append Images
    imageFiles.forEach((file) => {
      formData.append("images", file);
    });

    submitting.current = true;
    try {
      await addProperty(formData).unwrap();
      leaving.current = true;
      toast.success("Property submitted for approval.");
      const agentId = user?.agentProfileId;
      router.replace(access.role === "agent" && typeof agentId === "string" && /^[a-f0-9]{24}$/i.test(agentId)
        ? `/agents/${agentId}/properties`
        : "/my-properties");
    } catch (err) {
      setError(err?.data?.message || "Failed to create property. Please try again.");
      if (err?.status === 403 || err?.status === 401) {
        retryAccess();
        retryAuth();
      }
    } finally {
      submitting.current = false;
    }
  };

  

  return (
    <div className="min-h-screen bg-[#f6f8fb] flex justify-center mobile-safe-top">
      <div className="w-full max-w-[1100px] flex flex-col">
        {/* HEADER */}
        <div className="sticky top-0 z-50 bg-white border-b">
          <div className="h-16 px-4 flex items-center justify-between">
            <button
              onClick={requestClose}
              type="button"
              aria-label="Close add property"
              disabled={isLoading}
              className="size-10 rounded-full hover:bg-gray-200 disabled:opacity-50"
            >
              ✕
            </button>

            <h2 className="font-bold">Add Property</h2>

            <button
              onClick={submitHandler}
              disabled={isLoading || !canPost}
              className="invisible font-bold text-black disabled:opacity-50 lg:visible"
            >
              {isLoading ? "Saving..." : "Save"}
            </button>
          </div>
        </div>

        {error && <div role="alert" className="mx-4 mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-800">{error}</div>}
        {!canPost ? (
          <div className="flex flex-1 items-start justify-center px-4 py-10 sm:py-16">
            <div className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
              {authError || accessError ? <><h1 className="text-2xl font-bold">Could not check your listing access</h1><p className="mt-2 text-sm text-slate-600">Refresh your account before posting so we can confirm your listing allowance.</p><button type="button" onClick={() => authError ? retryAuth() : retryAccess()} className="mt-5 w-full rounded-xl bg-teal-700 px-4 py-3 font-semibold text-white">Try again</button></>
                : (!user && authLoading) || (user && !access) ? <p role="status" className="font-semibold text-slate-600">Checking your listing access…</p>
                : !user ? <><h1 className="text-2xl font-bold">List your property on NestMe</h1><p className="mt-2 text-sm text-slate-600">Sign in or create a free account to post your first property. You will return here after signing in.</p><Link replace href="/login?next=%2Fadd-property" className="mt-5 block rounded-xl bg-teal-700 px-4 py-3 text-center font-semibold text-white">Sign in / Register</Link></>
                : <><span className="material-symbols-outlined mb-3 text-4xl text-teal-700" aria-hidden="true">real_estate_agent</span><h1 className="text-2xl font-bold">Your free listing limit is reached</h1><p className="mt-2 text-sm leading-relaxed text-slate-600">Your standard account includes one free property listing. Subscribe to NestMe Agent to post unlimited properties while your subscription is active.</p><ul className="mt-5 space-y-2 text-sm font-medium text-slate-700"><li>✓ Unlimited property listings</li><li>✓ Dedicated agent dashboard</li><li>✓ Manage leads, enquiries and visits</li><li>✓ Track listing performance</li></ul><Link href="/subscribe" className="mt-6 block rounded-xl bg-teal-700 px-4 py-3 text-center font-semibold text-white">View subscription plans</Link><Link href="/my-properties" className="mt-3 block rounded-xl border border-slate-200 px-4 py-3 text-center font-semibold text-slate-700">Manage my properties</Link></>}
              </div>
            </div>
          ) : <>
        <div className="mx-4 mt-4 rounded-xl border border-teal-100 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-900">
          {access.role === "agent" ? "Active agent subscription · Unlimited listings" : access.role === "admin" ? "Administrator listing access" : "Standard account · Your free listing is available"}
        </div>
        <div className="flex flex-1 min-w-0">
          {/* FORM */}
          <div className="min-w-0 flex-1 overflow-y-auto">
            <div className="max-w-[720px] mx-auto pb-24">
              {/* LISTING TYPE */}
              <div className="p-4">
                <div className="flex bg-gray-200 rounded-xl p-1">
                  {["sale", "rent", "lease"].map((t) => (
                    <button
                      key={t}
                      onClick={() => setListingType(t)}
                      className={`flex-1 py-2 rounded-lg font-bold ${listingType === t ? "bg-white shadow" : "text-gray-500"
                        }`}
                    >
                      {t === "sale" ? "For Sale" : t === "rent" ? "For Rent" : "For Lease"}
                    </button>
                  ))}
                </div>
              </div>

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
                  label="Property Status"
                  value={form.listingStatus}
                  options={["available", "sold", "rented"]}
                  onChange={(e) => update("listingStatus", e.target.value)}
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

                <div
                  className="
  mt-6
  rounded-[28px]
  border
  border-slate-200
  bg-white
  p-5
  shadow-sm
  space-y-5
  "
                >

                  <div>
                    <p className="text-xs uppercase tracking-[3px] text-slate-400 font-semibold">
                      Property Location
                    </p>

                    <h3 className="text-2xl font-black text-slate-900 mt-1">
                      Pin Exact Property Location
                    </h3>

                    <p className="text-sm text-slate-500 mt-2">
                      Tap anywhere on map to select property location.
                    </p>
                  </div>

                  <MapPicker
                    initialPosition={{lat: form.lat, lng: form.lng}}
                    onSelect={({ lat, lng }) => {
                      update("lat", lat);
                      update("lng", lng);
                    }}
                  />

                  <div className="grid grid-cols-2 gap-4">

                    <div className="bg-slate-100 rounded-2xl p-4">
                      <p className="text-xs text-slate-500">
                        Latitude
                      </p>

                      <p className="font-bold mt-1">
                        {form.lat || "--"}
                      </p>
                    </div>

                    <div className="bg-slate-100 rounded-2xl p-4">
                      <p className="text-xs text-slate-500">
                        Longitude
                      </p>

                      <p className="font-bold mt-1">
                        {form.lng || "--"}
                      </p>
                    </div>

                  </div>

                </div>
                {/* <div className="grid grid-cols-2 gap-4">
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
                </div> */}
              </Section>

              {/* <Section title="Pin Location">
                <MapPicker
                  onSelect={({ lat, lng }) => {
                    update("lat", lat);
                    update("lng", lng);
                  }}
                />

                <div className="grid grid-cols-2 gap-4 mt-4">
                  <Input label="Latitude" value={form.lat} readOnly />
                  <Input label="Longitude" value={form.lng} readOnly />
                </div>
              </Section> */}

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
                {/* Upload Button */}
                <label className="flex items-center justify-center w-full h-40 border-2 border-dashed rounded-xl cursor-pointer hover:bg-gray-50 transition">
                  <div className="text-center">
                    <span className="material-symbols-outlined text-4xl text-gray-400">
                      add_photo_alternate
                    </span>
                    <p className="text-sm text-gray-500 mt-2">
                      Click to upload images
                    </p>
                  </div>

                  <input
                    type="file"
                    multiple
                    accept="image/*"
                    hidden
                    onChange={(e) => {
                      const files = Array.from(e.target.files);
                      setImageFiles((prev) => [...prev, ...files]);
                    }}
                  />
                </label>

                {/* Preview Images */}
                {imageFiles.length > 0 && (
                  <div className="grid grid-cols-3 gap-3 mt-4">
                    {imageFiles.map((file, index) => (
                      <div key={index} className="relative">
                        <Image
                          src={URL.createObjectURL(file)}
                          alt="preview"
                          width={1000}
                          height={300}
                          className="object-cover rounded-lg"
                        />

                        <button
                          type="button"
                          onClick={() =>
                            setImageFiles((prev) =>
                              prev.filter((_, i) => i !== index),
                            )
                          }
                          className="absolute top-1 right-1 bg-teal-700 text-white rounded-full px-2 text-xs"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                )}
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

        {/* MOBILE SAVE */}
        <div className="lg:hidden sticky bottom-0 bg-white border-t p-4">
          <button
            onClick={submitHandler}
            disabled={isLoading || !canPost}
            className="w-full h-12 bg-teal-700 text-white rounded-xl font-bold disabled:opacity-50"
          >
            {isLoading ? "Saving…" : "Submit for approval"}
          </button>
        </div>
        </>}
      </div>
      <dialog ref={discardDialog} aria-labelledby="discard-title" aria-describedby="discard-description" className="m-auto w-[calc(100%_-_2rem)] max-w-sm rounded-2xl border-0 bg-white p-6 shadow-2xl backdrop:bg-slate-950/50">
          <h2 id="discard-title" className="text-lg font-bold text-slate-900">Discard your changes?</h2>
          <p id="discard-description" className="mt-2 text-sm text-slate-600">Your unsaved property details will be lost.</p>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button type="button" onClick={() => discardDialog.current?.close()} className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-700">Keep editing</button>
            <button type="button" onClick={leavePage} className="rounded-xl bg-teal-700 px-4 py-2 font-semibold text-white">Discard and exit</button>
          </div>
      </dialog>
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
