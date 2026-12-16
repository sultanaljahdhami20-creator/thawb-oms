// Supabase returns an error object for failed writes. A successful HTTP
// response can also affect zero rows, so require the affected IDs.
export async function confirmedRecord(query) {
  const {data, error} = await query.select('id').single();
  if (error) throw error;
  if (data?.id == null) throw new Error('The database did not confirm the change');
  return data;
}

// Keep long selections within request URL limits. Earlier batches may have
// committed when a later batch fails, so reconcile each response separately.
export async function writeSelectedOrders(ids, mutation, onConfirmed) {
  const unique = [...new Set(ids)];
  if (!unique.length || unique.some(id => id == null || id === '')) {
    throw new Error('No valid order selection');
  }
  for (let i = 0; i < unique.length; i += 100) {
    const batch = unique.slice(i, i + 100);
    const {data, error} = await mutation().in('id', batch).select('id');
    if (error) throw error;
    const returned = new Set((data || []).map(row => row.id));
    const confirmed = new Set(batch.filter(id => returned.has(id)));
    if (confirmed.size) onConfirmed(confirmed);
    if (confirmed.size !== batch.length) throw new Error('Some orders were not updated');
  }
}
