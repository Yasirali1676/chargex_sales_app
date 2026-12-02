/**
 * VIEW **or** FULL — either tag is enough to open a page.
 * Write actions require FULL (plus FULL_ALIASES).
 */

export function unique_tags(tags) {
  return [...new Set((tags || []).filter(Boolean).map(String))];
}

export function read_tags(modules, module_key) {
  const module_perms = modules[module_key];
  if (!module_perms) return [];
  return unique_tags([
    module_perms.READ,
    ...(module_perms.READ_ALIASES || []),
    module_perms.FULL,
    ...(module_perms.FULL_ALIASES || []),
    module_perms.UPDATE,
    ...(module_perms.UPDATE_ALIASES || []),
    module_perms.DELETE,
    ...(module_perms.DELETE_ALIASES || []),
  ]);
}

export function write_tags(modules, module_key) {
  const module_perms = modules[module_key];
  if (!module_perms) return [];
  return unique_tags([
    module_perms.FULL,
    ...(module_perms.FULL_ALIASES || []),
  ]);
}

export function update_tags(modules, module_key) {
  const module_perms = modules[module_key];
  if (!module_perms) return [];
  const tags = unique_tags([
    module_perms.UPDATE,
    ...(module_perms.UPDATE_ALIASES || []),
  ]);
  return tags.length ? tags : write_tags(modules, module_key);
}

export function delete_tags(modules, module_key) {
  const module_perms = modules[module_key];
  if (!module_perms) return [];
  const tags = unique_tags([
    module_perms.DELETE,
    ...(module_perms.DELETE_ALIASES || []),
  ]);
  return tags.length ? tags : write_tags(modules, module_key);
}

export function has_any(user_tags, allowed_tags) {
  const set = new Set((user_tags || []).map(String));
  return (allowed_tags || []).some((tag) => set.has(String(tag)));
}

export function can_read(user_tags, modules, module_key) {
  return has_any(user_tags, read_tags(modules, module_key));
}

export function can_write(user_tags, modules, module_key) {
  return has_any(user_tags, write_tags(modules, module_key));
}

export function can_update(user_tags, modules, module_key) {
  return has_any(user_tags, update_tags(modules, module_key));
}

export function can_delete(user_tags, modules, module_key) {
  return has_any(user_tags, delete_tags(modules, module_key));
}

export function first_allowed_path(user_tags, modules, candidates) {
  for (const candidate of candidates || []) {
    const module_keys = candidate.anyModules || (candidate.module ? [candidate.module] : []);
    const allowed = candidate.access === 'write'
      ? module_keys.some((key) => can_write(user_tags, modules, key))
      : module_keys.some((key) => can_read(user_tags, modules, key));
    if (allowed) return candidate.path;
  }
  return null;
}
