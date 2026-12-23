import Image from "next/image";

export function SiteBackground() {
  return (
    <div className="site-bg" aria-hidden="true">
      <Image
        src="/bc-new.avif"
        alt=""
        fill
        preload
        fetchPriority="high"
        sizes="100vw"
        draggable={false}
        className="site-bg__image"
      />
      <div className="site-bg__scrim" />
      <div className="site-bg__vignette" />
    </div>
  );
}
