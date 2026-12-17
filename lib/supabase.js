import { createClient } from '@supabase/supabase-js';

const DEFAULT_SUPABASE_URL = 'https://ccwlyxjvsdzlrujnvrbk.supabase.co';

/**
 * 懒加载 Supabase 客户端。
 * 没配环境变量时返回 null，业务代码照常跑，只是不落库（方便本地先跑通起名）。
 */
export function getSupabase(override = {}) {
  // 项目地址不是密钥，可直接作为默认值；这样页面上只需再填 anon key
  const url = override.url || process.env.SUPABASE_URL || DEFAULT_SUPABASE_URL;
  const key = override.key || process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

/** 保存一条起名记录，返回 { id } 或 { error } */
export async function saveHistory({ requirement, result, modelName, sb }) {
  const supabase = getSupabase(sb);
  if (!supabase) return { skipped: true, reason: '未配置 SUPABASE_URL / SUPABASE_ANON_KEY' };

  const { data, error } = await supabase
    .from('name_history')
    .insert({
      user_requirement: requirement,
      name_result: result,
      model_name: modelName,
    })
    .select('id')
    .single();

  if (error) return { error: error.message };
  return { id: data?.id ?? null };
}

/** 读最近 20 条历史 */
export async function listHistory(limit = 20, sb = {}) {
  const supabase = getSupabase(sb);
  if (!supabase) return { items: [], warning: '未配置 SUPABASE_URL / SUPABASE_ANON_KEY' };

  const { data, error } = await supabase
    .from('name_history')
    .select('id,user_requirement,name_result,model_name,created_at')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) return { items: [], error: error.message };
  return { items: data || [] };
}
