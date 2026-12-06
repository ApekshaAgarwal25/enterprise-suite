import { supabase } from "@/integrations/supabase/client";

const BUCKET = "employee-files";

export async function uploadEmployeeFile(file: File, prefix: string): Promise<string> {
  const ext = file.name.split(".").pop() || "bin";
  const path = `${prefix}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { upsert: false });
  if (error) throw error;
  return path;
}

export async function signedUrl(path: string | null | undefined, expires = 3600): Promise<string | null> {
  if (!path) return null;
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, expires);
  if (error) return null;
  return data.signedUrl;
}

export async function signedUrlMap(paths: (string | null | undefined)[]): Promise<Record<string, string>> {
  const valid = Array.from(new Set(paths.filter((p): p is string => !!p)));
  if (!valid.length) return {};
  const { data } = await supabase.storage.from(BUCKET).createSignedUrls(valid, 3600);
  const map: Record<string, string> = {};
  data?.forEach((d) => {
    if (d.path && d.signedUrl) map[d.path] = d.signedUrl;
  });
  return map;
}
