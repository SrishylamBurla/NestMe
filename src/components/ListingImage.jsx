"use client";
import Image from "next/image";
import { useState } from "react";
import { listingLoader, responsiveUpload } from "@/lib/listingImage";

export default function ListingImage({ src, alt, onError, ...props }) {
  const [failed, setFailed] = useState(null);
  const resize = responsiveUpload(src) && failed !== src;
  return (
    <Image
      {...props}
      src={src}
      alt={alt}
      unoptimized={!resize}
      loader={resize ? listingLoader : undefined}
      onError={(event) => {
        // Accounts with restricted transformations can still serve the original.
        if (resize) setFailed(src);
        else onError?.(event);
      }}
    />
  );
}
