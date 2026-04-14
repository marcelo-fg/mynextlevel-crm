"use client";

import { useState } from "react";
import { X, ZoomIn } from "lucide-react";

interface PhotosGalleryProps {
  urls: string[];
  onRemove?: (url: string) => void;
}

export function PhotosGallery({ urls, onRemove }: PhotosGalleryProps) {
  const [lightbox, setLightbox] = useState<string | null>(null);

  if (urls.length === 0) return null;

  return (
    <>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {urls.map((url, i) => (
          <div key={i} className="relative group aspect-square rounded-lg overflow-hidden border border-gray-200 bg-gray-50">
            <img
              src={url}
              alt={`Photo ${i + 1}`}
              className="w-full h-full object-cover transition-transform group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center gap-1 opacity-0 group-hover:opacity-100">
              <button
                type="button"
                onClick={() => setLightbox(url)}
                className="p-1.5 bg-white/90 rounded-full hover:bg-white transition-colors"
              >
                <ZoomIn className="h-4 w-4 text-gray-700" />
              </button>
              {onRemove && (
                <button
                  type="button"
                  onClick={() => onRemove(url)}
                  className="p-1.5 bg-white/90 rounded-full hover:bg-red-100 transition-colors"
                >
                  <X className="h-4 w-4 text-red-500" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Lightbox */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <button
            type="button"
            className="absolute top-4 right-4 p-2 bg-white/10 hover:bg-white/20 rounded-full transition-colors"
            onClick={() => setLightbox(null)}
          >
            <X className="h-6 w-6 text-white" />
          </button>
          <img
            src={lightbox}
            alt="Agrandissement"
            className="max-w-full max-h-full rounded-xl shadow-2xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </>
  );
}
