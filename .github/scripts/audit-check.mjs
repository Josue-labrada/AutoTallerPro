// Quality gate 6 (dependencias): falla si `npm audit` reporta vulnerabilidades altas o críticas,
// excepto las aceptadas explícitamente abajo con su justificación.
// Uso: npm audit --json > audit.json ; node audit-check.mjs audit.json
import { readFileSync } from 'node:fs';

/** Avisos aceptados. Cada uno debe tener una razón verificable; revisar en cada actualización de minio. */
const ACCEPTED = {
  // decode-uri-component <=0.5.0 (DoS por reemplazo cuadrático), dependencia de minio -> query-string@7.
  // minio solo usa query-string.stringify(); la decodificación vulnerable solo se ejecuta en parse().
  // No hay versión corregida compatible: query-string>=8 y decode-uri-component>=0.3 son solo ESM
  // y rompen la API que usa minio (comprobado el 28/11/2026 con minio 8.0.7, la versión más reciente).
  'GHSA-qr28-fpjm-wq7f': 'Ruta vulnerable (parse) no usada por minio; sin corrección compatible.',
};

const BLOCKING = new Set(['high', 'critical']);
const report = JSON.parse(readFileSync(process.argv[2], 'utf8'));

const advisories = new Map();
for (const vuln of Object.values(report.vulnerabilities ?? {})) {
  for (const via of vuln.via) {
    if (typeof via === 'object' && BLOCKING.has(via.severity)) {
      const id = via.url.split('/').pop();
      advisories.set(id, { id, severity: via.severity, pkg: via.name, title: via.title });
    }
  }
}

let failed = false;
for (const a of advisories.values()) {
  const reason = ACCEPTED[a.id];
  if (reason) {
    console.log(`ACEPTADA  ${a.severity.padEnd(8)} ${a.pkg}: ${a.title} (${a.id})\n          Razón: ${reason}`);
  } else {
    console.log(`BLOQUEA   ${a.severity.padEnd(8)} ${a.pkg}: ${a.title} (${a.id})`);
    failed = true;
  }
}

const counts = report.metadata?.vulnerabilities ?? {};
console.log(`\nResumen npm audit: ${JSON.stringify(counts)}`);
if (failed) {
  console.log('Resultado: hay vulnerabilidades altas o críticas no aceptadas.');
  process.exit(1);
}
console.log('Resultado: 0 vulnerabilidades altas o críticas sin aceptar.');
