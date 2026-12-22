import Link from "next/link";

export const NotFound = ({
  homeHref = "/dashboard",
  title = "404",
  message = "Halaman yang Anda cari tidak ditemukan atau sudah dipindahkan.",
  buttonLabel = "Kembali ke Beranda",
}: {
  homeHref?: string;
  title?: string;
  message?: string;
  buttonLabel?: string;
}) => {
  return (
    <div className="relative flex min-h-svh w-full items-center justify-center overflow-hidden px-4 py-12">
      <div
        className="pointer-events-none absolute inset-0 bg-slate-950/65 backdrop-blur-[2px]"
        aria-hidden="true"
      />

      <div className="relative z-10 -translate-y-4 text-center sm:-translate-y-8">
        <h1 className="mb-3 text-6xl font-bold text-white sm:mb-4 sm:text-8xl">
          {title}
        </h1>
        <p className="mx-auto mb-7 max-w-[560px] text-base text-white/85 sm:mb-8 sm:text-xl">
          {message}
        </p>
        <Link
          href={homeHref}
          className="inline-flex items-center justify-center rounded-md bg-white px-6 py-3 text-sm font-semibold text-[#1e3266] shadow-sm transition-colors hover:bg-white/90"
        >
          {buttonLabel}
        </Link>
      </div>
    </div>
  );
};

export default NotFound;
