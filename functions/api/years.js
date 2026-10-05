const json = (body, status = 200) => Response.json(body, {
  status,
  headers: {
    'Cache-Control': status === 200 ? 'public, max-age=300, stale-while-revalidate=60' : 'no-store',
    'Vary': 'Accept-Encoding'
  }
});

export async function onRequest(context) {
  if (!['GET', 'HEAD'].includes(context.request.method)) {
    return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
  }
  try {
    const { results } = await context.env.DB.prepare(
      `SELECT year, is_active AS isActive
       FROM sbm_editions WHERE status = ? ORDER BY year DESC`
    ).bind('published').all();
    const rows = results || [];
    const active = rows.find((item) => item.isActive === 1) || rows[0];
    return json({ years: rows.map(({ year }) => ({ year })), activeYear: active?.year ?? null });
  } catch {
    return json({ error: 'Data SBM belum dapat dimuat.' }, 500);
  }
}
