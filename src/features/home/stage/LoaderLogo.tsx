import { useQuery } from "@tanstack/react-query";
import type { LoaderKind } from "@/lib/types";
import { LoaderIcon } from "@/components/instance/LoaderIcon";

const BRAND: Partial<Record<LoaderKind, string>> = {
  fabric: "#dbd0b4",
  quilt: "#c796f9",
  forge: "#959eef",
  neoforge: "#f99e6b",
};

type Tag = { name: string; icon: string };

function useLoaderLogos() {
  return useQuery({
    queryKey: ["modrinth", "loader-logos", 2],
    queryFn: async () => {
      const res = await fetch("https://api.modrinth.com/v2/tag/loader");
      if (!res.ok) throw new Error(String(res.status));
      const tags = (await res.json()) as Tag[];
      const svg = (icon: string) => (icon.includes("xmlns=") ? icon : icon.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"'));
      return Object.fromEntries(tags.filter((t) => t.icon?.startsWith("<svg")).map((t) => [t.name, `url("data:image/svg+xml,${encodeURIComponent(svg(t.icon))}")`]));
    },
    staleTime: Infinity,
    gcTime: Infinity,
    retry: 1,
  });
}

export function LoaderLogo({ loader, size }: { loader: LoaderKind; size: number }) {
  const logos = useLoaderLogos().data;
  const mask = logos?.[loader];
  if (!mask || !BRAND[loader]) return <LoaderIcon loader={loader} size={size} />;
  return (
    <span
      aria-hidden
      className="block shrink-0"
      style={{ width: size, height: size, background: BRAND[loader], maskImage: mask, WebkitMaskImage: mask, maskSize: "contain", maskRepeat: "no-repeat", maskPosition: "center" }}
    />
  );
}
