const json = (value, status = 200) => Response.json(value, {
  status,
  headers: {
    'Cache-Control': status === 200 ? 'public, max-age=300, s-maxage=3600' : 'no-store',
    'Vary': 'Accept-Encoding'
  }
});

export async function onRequest(context) {
  if (!['GET', 'HEAD'].includes(context.request.method)) {
    return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
  }
  const rawYear = Array.isArray(context.params.year) ? context.params.year[0] : context.params.year;
  if (typeof rawYear !== 'string' || !/^20\d{2}$/.test(rawYear)) return json({ error: 'Tahun tidak valid.' }, 400);
  const year = Number(rawYear);
  try {
    const db = context.env.DB;
    const edition = await db.prepare(
      `SELECT year, regulation_number AS regulationNumber
       FROM sbm_editions WHERE year = ? AND status = ? AND is_active = 1`
    ).bind(year, 'published').first();
    if (!edition) return json({ error: 'Data SBM tidak ditemukan.' }, 404);
    const [daily, hotel, transport, flights, routeResult] = await db.batch([
      db.prepare('SELECT province, rate FROM daily_rates WHERE year = ?').bind(year),
      db.prepare('SELECT province, grade_iv_rate, grade_i_iii_rate, eselon_ii_rate, eselon_i_rate FROM hotel_rates WHERE year = ?').bind(year),
      db.prepare('SELECT province, one_way_rate FROM airport_transport_rates WHERE year = ?').bind(year),
      db.prepare('SELECT destination, business_round_trip_rate, economy_round_trip_rate FROM flight_rates WHERE year = ?').bind(year),
      db.prepare(`SELECT route_id, route_type, label, aliases_json, province, gateway, capital,
        ground_one_way_rate, route_label, options_json FROM routes WHERE year = ? ORDER BY sort_order`).bind(year)
    ]);
    const toMap = (rows, key, value) => Object.fromEntries((rows.results || []).map((row) => [row[key], value(row)]));
    const routes = (routeResult.results || []).map((row) => {
      let aliases = [];
      try { aliases = JSON.parse(row.aliases_json || '[]'); } catch { aliases = []; }
      const options = JSON.parse(row.options_json || '{}');
      return {
        ...(Object.keys(options).length ? {options} : {}),
        id: row.route_id, type: row.route_type, label: row.label,
        ...(Array.isArray(aliases) && aliases.length ? { aliases } : {}), province: row.province,
        ...(row.gateway ? { gateway: row.gateway } : {}),
        ...(row.capital ? { capital: row.capital } : {}),
        ...(row.ground_one_way_rate !== null ? { groundRate: row.ground_one_way_rate } : {}),
        routeLabel: row.route_label
      };
    });
    return json({ ...edition, sbm: {
      daily: toMap(daily, 'province', (r) => r.rate),
      hotel: toMap(hotel, 'province', (r) => [r.grade_iv_rate, r.grade_i_iii_rate, r.eselon_ii_rate, r.eselon_i_rate]),
      transport: toMap(transport, 'province', (r) => r.one_way_rate),
      flights: toMap(flights, 'destination', (r) => [r.business_round_trip_rate, r.economy_round_trip_rate])
    }, routes });
  } catch {
    return json({ error: 'Data SBM belum dapat dimuat.' }, 500);
  }
}
