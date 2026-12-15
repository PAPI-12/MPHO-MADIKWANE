import type { CSSProperties, Ref } from "react";
import { PHOTOS } from "../data/media";

type PhotoProps = {
  /** Manifest key, e.g. "/images/city.jpg". */
  src: string;
  alt: string;
  className?: string;
  /** Responsive sizes hint (defaults to full-bleed). */
  sizes?: string;
  /** Above-the-fold image: eager + high fetch priority + sync decode. */
  priority?: boolean;
  /** `false` overrides the eager default for priority images. */
  eager?: boolean;
  style?: CSSProperties;
  imgRef?: Ref<HTMLImageElement>;
  draggable?: boolean;
};

/**
 * The single image primitive for the site.
 *
 * Reads the generated manifest (`src/data/media.ts`): content-hashed WebP
 * renditions via srcset (the browser picks the right weight), intrinsic
 * width/height (zero layout shift), and a 24 px inline LQIP painted as the
 * element's background so every photo has an instant blur-up while the real
 * bytes stream in. Monochrome is baked into the files themselves.
 */
export function Photo({
  src,
  alt,
  className = "",
  sizes = "100vw",
  priority = false,
  eager,
  style,
  imgRef,
  draggable,
}: PhotoProps) {
  const entry = PHOTOS[src];

  if (!entry) {
    // Unknown key — still render a plain img so nothing silently disappears.
    return (
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        sizes={sizes}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding={priority ? "sync" : "async"}
        className={className}
        style={style}
        draggable={draggable}
      />
    );
  }

  const isEager = eager ?? priority;

  return (
    <img
      ref={imgRef}
      src={entry.src}
      srcSet={entry.srcSet}
      sizes={sizes}
      width={entry.w}
      height={entry.h}
      alt={alt}
      loading={isEager ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : isEager ? "auto" : "low"}
      decoding={priority ? "sync" : "async"}
      draggable={draggable}
      className={className}
      style={{
        backgroundImage: `url(${entry.lqip})`,
        backgroundSize: "cover",
        backgroundPosition: "center",
        backgroundRepeat: "no-repeat",
        ...style,
      }}
    />
  );
}
