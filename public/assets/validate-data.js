'use strict';

globalThis.RabData = (() => {
  const record = value => value && typeof value === 'object' && !Array.isArray(value);
  const text = value => typeof value === 'string' && value.length > 0 && value.length <= 240;
  const rate = value => Number.isSafeInteger(value) && value > 0 && value <= 999999999;
  const types = ['direct_air','air_ground','direct_ground','manual_direct','manual_ground'];
  function validate(data, year) {
    if (!record(data) || data.year !== year || !Number.isInteger(year) || year < 2000 || year > 2099 ||
        !text(data.regulationNumber) || !record(data.sbm) || !Array.isArray(data.routes) ||
        !data.routes.length || data.routes.length > 2000) throw Error('Metadata SBM tidak valid.');
    for (const [name, width] of [['daily',0],['hotel',4],['transport',0],['flights',2]]) {
      const table = data.sbm[name];
      if (!record(table) || !Object.keys(table).length) throw Error(`Tabel ${name} kosong.`);
      for (const [key, value] of Object.entries(table)) {
        if (!text(key) || ['__proto__','constructor','prototype'].includes(key) ||
            (width ? !Array.isArray(value) || value.length !== width || !value.every(rate) : !rate(value))) {
          throw Error(`Tarif ${name} tidak valid.`);
        }
      }
    }
    const ids = new Set(), regions = new Set();
    for (const route of data.routes) {
      if (!record(route) || !/^[a-zA-Z0-9_-]{1,64}$/.test(route.id) || ids.has(route.id) ||
          ['__proto__','constructor','prototype'].includes(route.id) || !types.includes(route.type) ||
          !text(route.label) || !text(route.province) || !text(route.routeLabel) ||
          !Object.hasOwn(data.sbm.daily, route.province) || !Object.hasOwn(data.sbm.hotel, route.province) ||
          (route.aliases !== undefined && (!Array.isArray(route.aliases) || route.aliases.length > 20 || !route.aliases.every(text)))) {
        throw Error('Rute SBM tidak valid atau duplikat.');
      }
      if (['direct_air','air_ground'].includes(route.type) &&
          (!text(route.gateway) || !Object.hasOwn(data.sbm.flights, route.gateway) || !Object.hasOwn(data.sbm.transport,'DKI JAKARTA'))) {
        throw Error('Tarif penerbangan tidak lengkap.');
      }
      if (route.type === 'direct_air' && !Object.hasOwn(data.sbm.transport,route.province) && route.options?.airportTransfer !== 'missing') throw Error('Tarif bandara tidak lengkap.');
      if (['air_ground','direct_ground'].includes(route.type) && (!rate(route.groundRate) || !text(route.capital))) throw Error('Tarif darat tidak lengkap.');
      const o = route.options;
      if (o !== undefined && (!record(o) || Object.keys(o).some(k => !['adminCode','airportTransfer','viaAvailable','localOnly'].includes(k)) ||
          (o.adminCode !== undefined && (typeof o.adminCode !== 'string' || !/^[0-9]{4}$/.test(o.adminCode) || regions.has(o.adminCode))) ||
          (o.airportTransfer !== undefined && (o.airportTransfer !== 'missing' || route.type !== 'direct_air' || Object.hasOwn(data.sbm.transport,route.province))) ||
          (o.viaAvailable !== undefined && (o.viaAvailable !== true || route.type !== 'manual_ground' || !rate(route.groundRate) || !text(route.capital))) ||
          (o.localOnly !== undefined && (o.localOnly !== true || route.type !== 'manual_direct' || route.province !== 'DKI JAKARTA' || !/^317[1-5]$/.test(o.adminCode))))) throw Error('Status komponen tidak valid.');
      if (route.groundRate !== undefined && !rate(route.groundRate)) throw Error('Tarif darat tidak valid.');
      if (route.type === 'air_ground' && route.gateway.replaceAll(' ','').toUpperCase() !== route.capital.replaceAll(' ','').toUpperCase()) throw Error('Segmen rute tidak berkesinambungan.');
      if (o?.adminCode) regions.add(o.adminCode);
      if (/^317[1-5]$/.test(o?.adminCode) && !o.localOnly) throw Error('Kelayakan luar kota belum ditentukan.');
      ids.add(route.id);
    }
    return data;
  }
  return {validate};
})();
