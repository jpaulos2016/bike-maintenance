import FitParser from 'fit-file-parser';
import type { ParsedTelemetryActivity } from '../types.ts';
import { getTodayIsoDate } from './formatters.ts';

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function cleanTitleFromFilename(fileName: string): string {
  const base = fileName.replace(/\.(fit|gpx)$/i, '').replace(/[_-]+/g, ' ').trim();
  if (!base) return 'Pedal importado';
  return base.charAt(0).toUpperCase() + base.slice(1).slice(0, 110);
}

function toIsoDateOnly(value: Date | string | undefined | null): string {
  if (!value) return getTodayIsoDate();
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return getTodayIsoDate();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function buildFingerprint(
  source: 'fit' | 'gpx',
  startTimeIso: string,
  distanceKm: number,
  movingTimeSec: number,
  fileName: string
): string {
  const roundedDist = Math.round(distanceKm * 100); // 10m resolution
  const roundedTime = Math.round(movingTimeSec);
  const normalizedTs = startTimeIso ? startTimeIso.slice(0, 19).replace(/[^0-9]/g, '') : '';
  if (normalizedTs) {
    return `${source}_${normalizedTs}_${roundedDist}_${roundedTime}`;
  }
  const safeName = fileName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 60);
  return `${source}_${safeName}_${roundedDist}_${roundedTime}`;
}

export async function parseFitFile(file: File): Promise<ParsedTelemetryActivity> {
  const buffer = await file.arrayBuffer();
  if (buffer.byteLength < 14) {
    throw new Error('Arquivo .FIT inválido ou vazio.');
  }

  const parser = new FitParser({
    force: true,
    strict: false,
    lengthUnit: 'km',
    speedUnit: 'km/h',
    mode: 'list',
  });

  const data = await parser.parseAsync(buffer);
  const session = data.sessions?.[0];
  const records = data.records ?? [];
  const firstRecordWithTime = records.find((r) => r.timestamp instanceof Date);
  const lastRecordWithTime = [...records].reverse().find((r) => r.timestamp instanceof Date);

  const startDateObj =
    (session?.start_time instanceof Date ? session.start_time : undefined) ??
    (firstRecordWithTime?.timestamp instanceof Date ? firstRecordWithTime.timestamp : undefined) ??
    (session?.timestamp instanceof Date ? session.timestamp : undefined);

  let distanceKm = 0;
  if (typeof session?.total_distance === 'number' && session.total_distance > 0) {
    distanceKm = session.total_distance;
  } else {
    const maxRecDist = records.reduce((max, r) => {
      const val = typeof r.distance === 'number' ? r.distance : 0;
      return val > max ? val : max;
    }, 0);
    distanceKm = maxRecDist;
  }

  // Fallback: compute distance via GPS coordinates if session total_distance is absent
  if (distanceKm <= 0 && records.length > 1) {
    let meters = 0;
    for (let i = 1; i < records.length; i++) {
      const prev = records[i - 1];
      const curr = records[i];
      if (
        typeof prev.position_lat === 'number' &&
        typeof prev.position_long === 'number' &&
        typeof curr.position_lat === 'number' &&
        typeof curr.position_long === 'number'
      ) {
        const seg = haversineMeters(
          prev.position_lat,
          prev.position_long,
          curr.position_lat,
          curr.position_long
        );
        if (seg < 2000) meters += seg;
      }
    }
    distanceKm = meters / 1000;
  }

  let movingTimeSec = 0;
  if (typeof session?.total_timer_time === 'number' && session.total_timer_time > 0) {
    movingTimeSec = session.total_timer_time;
  } else if (typeof session?.total_elapsed_time === 'number' && session.total_elapsed_time > 0) {
    movingTimeSec = session.total_elapsed_time;
  } else if (firstRecordWithTime?.timestamp && lastRecordWithTime?.timestamp) {
    movingTimeSec = Math.max(
      0,
      (lastRecordWithTime.timestamp.getTime() - firstRecordWithTime.timestamp.getTime()) / 1000
    );
  }

  let elevationGainM = 0;
  if (typeof session?.total_ascent === 'number' && session.total_ascent >= 0) {
    // Note: fit-file-parser converts lengthUnit='km' only to distance fields or also ascent?
    // Guard cleanly: if total_ascent < 20 and records show larger altitude delta, compute from records.
    elevationGainM = session.total_ascent;
  }

  // If parser scaled total_ascent into km (small decimal), detect and compute accurately from altitude deltas
  if (records.length > 2) {
    const altitudes = records
      .map((r) => (typeof r.altitude === 'number' ? r.altitude : null))
      .filter((a): a is number => a !== null);

    if (altitudes.length > 2) {
      const sampleRange = Math.max(...altitudes) - Math.min(...altitudes);
      const scaleFactor = sampleRange > 0 && sampleRange < 5 ? 1000 : 1; // convert km -> m if scaled
      let gain = 0;
      let anchor = altitudes[0] * scaleFactor;
      for (let i = 1; i < altitudes.length; i++) {
        const current = altitudes[i] * scaleFactor;
        const diff = current - anchor;
        if (diff >= 2.0) {
          gain += diff;
          anchor = current;
        } else if (diff <= -2.0) {
          anchor = current;
        }
      }
      if (elevationGainM === 0 || (elevationGainM < 20 && gain > 30)) {
        elevationGainM = gain;
      } else if (elevationGainM > 0 && elevationGainM < 15 && sampleRange < 5) {
        elevationGainM = elevationGainM * 1000;
      }
    }
  }

  if (distanceKm <= 0) {
    throw new Error('Não foi possível encontrar distância percorrida válida neste arquivo .FIT.');
  }

  const startIso = startDateObj ? startDateObj.toISOString() : '';
  const roundedDistance = Number(distanceKm.toFixed(2));
  const roundedElevation = Math.round(elevationGainM);
  const roundedTime = Math.round(movingTimeSec);

  return {
    source: 'fit',
    title: cleanTitleFromFilename(file.name),
    fileName: file.name.slice(0, 180),
    fingerprint: buildFingerprint('fit', startIso, roundedDistance, roundedTime, file.name),
    activityDate: toIsoDateOnly(startDateObj),
    distanceKm: roundedDistance,
    movingTimeSec: roundedTime,
    elevationGainM: roundedElevation,
  };
}

export async function parseGpxFile(file: File): Promise<ParsedTelemetryActivity> {
  const xmlText = await file.text();
  if (!xmlText || !xmlText.includes('<gpx')) {
    throw new Error('Arquivo .GPX inválido ou estrutura XML ausente.');
  }

  const domParser = new DOMParser();
  const xml = domParser.parseFromString(xmlText, 'application/xml');
  const parserError = xml.querySelector('parsererror');
  if (parserError) {
    throw new Error('Erro ao ler XML do arquivo .GPX.');
  }

  const nameNode =
    xml.querySelector('trk > name') ?? xml.querySelector('metadata > name');
  const metaTimeNode = xml.querySelector('metadata > time');
  const trkpts = Array.from(xml.querySelectorAll('trkpt'));
  const points = trkpts.length > 0 ? trkpts : Array.from(xml.querySelectorAll('rtept'));

  if (points.length < 2) {
    throw new Error('O arquivo .GPX não contém pontos de trilha suficientes.');
  }

  let totalMeters = 0;
  let totalMovingSec = 0;
  let elevationGainM = 0;
  let eleAnchor: number | null = null;
  let firstTimeIso = metaTimeNode?.textContent?.trim() || '';

  let prevLat: number | null = null;
  let prevLon: number | null = null;
  let prevTimeMs: number | null = null;

  for (const pt of points) {
    const lat = Number.parseFloat(pt.getAttribute('lat') || '');
    const lon = Number.parseFloat(pt.getAttribute('lon') || '');
    if (Number.isNaN(lat) || Number.isNaN(lon)) continue;

    const eleText = pt.querySelector('ele')?.textContent?.trim();
    const ele = eleText ? Number.parseFloat(eleText) : null;
    const timeText = pt.querySelector('time')?.textContent?.trim();
    const timeMs = timeText ? Date.parse(timeText) : null;

    if (!firstTimeIso && timeText) {
      firstTimeIso = timeText;
    }

    if (prevLat !== null && prevLon !== null) {
      const segMeters = haversineMeters(prevLat, prevLon, lat, lon);
      if (segMeters >= 0.5 && segMeters < 5000) {
        totalMeters += segMeters;
      }

      if (prevTimeMs !== null && timeMs !== null && !Number.isNaN(timeMs) && timeMs > prevTimeMs) {
        const dtSec = (timeMs - prevTimeMs) / 1000;
        const speedKmh = dtSec > 0 ? (segMeters / dtSec) * 3.6 : 0;
        if (dtSec <= 600 && speedKmh >= 0.8 && speedKmh <= 120) {
          totalMovingSec += dtSec;
        }
      }
    }

    if (ele !== null && !Number.isNaN(ele)) {
      if (eleAnchor === null) {
        eleAnchor = ele;
      } else {
        const diff = ele - eleAnchor;
        if (diff >= 2.0) {
          elevationGainM += diff;
          eleAnchor = ele;
        } else if (diff <= -2.0) {
          eleAnchor = ele;
        }
      }
    }

    prevLat = lat;
    prevLon = lon;
    if (timeMs !== null && !Number.isNaN(timeMs)) {
      prevTimeMs = timeMs;
    }
  }

  const distanceKm = Number((totalMeters / 1000).toFixed(2));
  if (distanceKm <= 0) {
    throw new Error('Distância zero encontrada nos pontos do arquivo .GPX.');
  }

  const movingTimeSec = Math.round(totalMovingSec);
  const titleText = nameNode?.textContent?.trim();
  const title = titleText ? titleText.slice(0, 120) : cleanTitleFromFilename(file.name);

  return {
    source: 'gpx',
    title,
    fileName: file.name.slice(0, 180),
    fingerprint: buildFingerprint('gpx', firstTimeIso, distanceKm, movingTimeSec, file.name),
    activityDate: toIsoDateOnly(firstTimeIso || undefined),
    distanceKm,
    movingTimeSec,
    elevationGainM: Math.round(elevationGainM),
  };
}

export async function parseTelemetryFile(file: File): Promise<ParsedTelemetryActivity> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.fit')) {
    return parseFitFile(file);
  }
  if (lower.endsWith('.gpx')) {
    return parseGpxFile(file);
  }
  throw new Error(`Formato não suportado (${file.name}). Envie arquivos .FIT ou .GPX.`);
}

export function generateSampleGpxContent(variant: 'trail' | 'xc' = 'trail'): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const dateLabel = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const startMs = new Date(`${dateLabel}T07:30:00Z`).getTime();

  const points: string[] = [];
  const totalPts = 120;
  let lat = variant === 'trail' ? -22.9068 : -23.5505;
  let lon = variant === 'trail' ? -43.1729 : -46.6333;
  let ele = variant === 'trail' ? 420 : 760;

  for (let i = 0; i < totalPts; i++) {
    lat += 0.0018 + Math.sin(i * 0.21) * 0.0005;
    lon += 0.0014 + Math.cos(i * 0.17) * 0.0004;
    ele += i < 65 ? 9.5 + Math.sin(i * 0.5) * 3 : -4.2 + Math.cos(i * 0.4) * 2;
    const t = new Date(startMs + i * 48 * 1000).toISOString();
    points.push(
      `      <trkpt lat="${lat.toFixed(6)}" lon="${lon.toFixed(6)}"><ele>${ele.toFixed(1)}</ele><time>${t}</time></trkpt>`
    );
  }

  const name =
    variant === 'trail' ? 'Trilha Florestal Exemplo MTB' : 'Estradão Rápido Exemplo XC';

  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="OficinaMTB" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata>
    <name>${name}</name>
    <time>${new Date(startMs).toISOString()}</time>
  </metadata>
  <trk>
    <name>${name}</name>
    <trkseg>
${points.join('\n')}
    </trkseg>
  </trk>
</gpx>`;
}
