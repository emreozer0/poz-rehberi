// VIP/Pro kullanıcıların pozlarının bulut yedeği (Supabase Storage + user_poses tablosu).
// Erişim RLS ile sunucu tarafında da is_pro() şartına bağlıdır (bkz. supabase/migration_vip_poses.sql).
import { getSupabase } from './supabase';
import { listCustom, saveCustom, type StoredPose } from './customPoses';

const BUCKET = 'user-poses';

export async function uploadPose(userId: string, p: StoredPose) {
  const sb = getSupabase();
  const path = `${userId}/${p.id}.${p.blob.type === 'image/png' ? 'png' : 'jpg'}`;
  const up = await sb.storage.from(BUCKET).upload(path, p.blob, { contentType: p.blob.type, upsert: true });
  if (up.error) throw up.error;
  const { error } = await sb.from('user_poses').upsert({ id: p.id, user_id: userId, name: p.name, path });
  if (error) throw error;
}

export async function removeCloudPose(id: string) {
  const sb = getSupabase();
  const { data } = await sb.from('user_poses').select('path').eq('id', id).maybeSingle();
  if (data?.path) await sb.storage.from(BUCKET).remove([data.path]);
  await sb.from('user_poses').delete().eq('id', id);
}

/** Yerel ↔ bulut eşitle. Dönüş: yerelde olmayıp buluttan inen pozlar. */
export async function syncPoses(userId: string): Promise<StoredPose[]> {
  const sb = getSupabase();
  const { data: rows, error } = await sb.from('user_poses').select('id,name,path,created_at');
  if (error) throw error;
  const local = await listCustom();
  const localIds = new Set(local.map((p) => p.id));
  const cloudIds = new Set((rows ?? []).map((r) => r.id as string));

  const downloaded: StoredPose[] = [];
  for (const r of rows ?? []) {
    if (localIds.has(r.id)) continue;
    const { data: blob } = await sb.storage.from(BUCKET).download(r.path);
    if (!blob) continue;
    const sp: StoredPose = { id: r.id, name: r.name, blob, createdAt: new Date(r.created_at).getTime() };
    await saveCustom(sp);
    downloaded.push(sp);
  }
  for (const p of local) {
    if (!cloudIds.has(p.id)) await uploadPose(userId, p).catch(() => {});
  }
  return downloaded;
}
