import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Images } from "./textures";

export interface LobbyAssets {
  images: Images;
}

async function decode(urls: Record<string, string>): Promise<Images> {
  const pairs = await Promise.all(
    Object.entries(urls).map(async ([name, src]) => {
      const img = new Image();
      img.src = src;
      try {
        await img.decode();
        return [name, img] as const;
      } catch {
        return null;
      }
    }),
  );
  return Object.fromEntries(pairs.filter((p): p is readonly [string, HTMLImageElement] => !!p));
}

async function load(): Promise<LobbyAssets> {
  const raw = await api.lobbyTextures().catch(() => ({ textures: {} }));
  return { images: await decode(raw.textures) };
}

export function useLobbyAssets() {
  const q = useQuery({ queryKey: ["lobby-assets"], queryFn: load, staleTime: Infinity, gcTime: Infinity, retry: false });
  return q.data;
}

