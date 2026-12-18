const CSV_HEADERS = [
  'No. Registrasi',
  'Nama Lengkap Anak',
  'NIK',
  'Nama Panggilan',
  'Tempat Lahir',
  'Tanggal Lahir',
  'Usia',
  'Jenis Kelamin',
  'Anak Ke',
  'Jumlah Saudara',
  'Tahun Ajaran',
  'Nama Ayah',
  'Pekerjaan Ayah',
  'Nama Ibu',
  'Pekerjaan Ibu',
  'No. HP / WhatsApp',
  'Email Wali',
  'Alamat',
  'Tanggal Daftar',
  'Status Seleksi',
  'Status Berkas',
  'Catatan Verifikasi',
];

function formatCsvCell(value) {
  if (value === null || value === undefined || value === '') {
    return '""';
  }
  const str = String(value);
  const safeStr = /^[=+\-@]/.test(str) && str !== '—' ? `'${str}` : str;
  const escaped = safeStr.replace(/"/g, '""');
  return `"${escaped}"`;
}

/**
 * Generates an Excel-ready UTF-8 BOM CSV string with 22 applicant report columns.
 */
export function buildApplicantsCsv(applicants) {
  const headerLine = CSV_HEADERS.map(formatCsvCell).join(',');
  const dataLines = applicants.map((item) => {
    const rowValues = [
      item.id,
      item.name,
      item.nik || '—',
      item.nickname,
      item.birthPlace,
      item.birthDate,
      item.age || '—',
      item.gender,
      item.childOrder,
      item.totalSiblings,
      item.schoolYear,
      item.father?.name || '—',
      item.father?.job || '—',
      item.mother?.name || '—',
      item.mother?.job || '—',
      item.phone,
      item.email || '—',
      item.address,
      item.date,
      item.status,
      item.docs,
      item.verificationNote || '—',
    ];
    return rowValues.map(formatCsvCell).join(',');
  });

  return `\uFEFF${[headerLine, ...dataLines].join('\r\n')}`;
}
