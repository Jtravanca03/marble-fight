export const COUNTRIES = [
  { id: 'portugal', name: 'PORTUGAL', primaryColor: 0xff0000, frameIndex: 0 },
  { id: 'brasil', name: 'BRAZIL', primaryColor: 0xffdf00, frameIndex: 1 },
  { id: 'argentina', name: 'ARGENTINA', primaryColor: 0x74acdf, frameIndex: 2 },
  { id: 'alemanha', name: 'GERMANY', primaryColor: 0xdd0000, frameIndex: 3 },
  { id: 'franca', name: 'FRANCE', primaryColor: 0x0055a4, frameIndex: 4 },
  { id: 'espanha', name: 'SPAIN', primaryColor: 0xaa151b, frameIndex: 5 },
  { id: 'inglaterra', name: 'ENGLAND', primaryColor: 0xcf142b, frameIndex: 6 },
  { id: 'italia', name: 'ITALY', primaryColor: 0x009246, frameIndex: 7 },
  { id: 'holanda', name: 'NETHERLANDS', primaryColor: 0xae1c28, frameIndex: 8 },
  { id: 'belgica', name: 'BELGIUM', primaryColor: 0xfdca00, frameIndex: 9 },
  { id: 'croacia', name: 'CROATIA', primaryColor: 0xff0000, frameIndex: 10 },
  { id: 'suica', name: 'SWITZERLAND', primaryColor: 0xff0000, frameIndex: 11 },
  { id: 'uruguai', name: 'URUGUAY', primaryColor: 0x7bafd4, frameIndex: 12 },
  { id: 'colombia', name: 'COLOMBIA', primaryColor: 0xfcd116, frameIndex: 13 },
  { id: 'mexico', name: 'MEXICO', primaryColor: 0x006847, frameIndex: 14 },
  { id: 'estados_unidos', name: 'UNITED STATES', primaryColor: 0xb22234, frameIndex: 15 },
  { id: 'japao', name: 'JAPAN', primaryColor: 0xbc002d, frameIndex: 16 },
  { id: 'coreia_do_sul', name: 'SOUTH KOREA', primaryColor: 0xcd2e3a, frameIndex: 17 },
  { id: 'marrocos', name: 'MOROCCO', primaryColor: 0xc1272d, frameIndex: 18 },
  { id: 'senegal', name: 'SENEGAL', primaryColor: 0x00853f, frameIndex: 19 },
  { id: 'australia', name: 'AUSTRALIA', primaryColor: 0x00008b, frameIndex: 20 },
  { id: 'canada', name: 'CANADA', primaryColor: 0xff0000, frameIndex: 21 },
  { id: 'polonia', name: 'POLAND', primaryColor: 0xdc143c, frameIndex: 22 },
  { id: 'dinamarca', name: 'DENMARK', primaryColor: 0xc60c30, frameIndex: 23 },
  { id: 'suecia', name: 'SWEDEN', primaryColor: 0xfecc00, frameIndex: 24 },
  { id: 'servia', name: 'SERBIA', primaryColor: 0xc6363c, frameIndex: 25 },
  { id: 'chile', name: 'CHILE', primaryColor: 0xd52b1e, frameIndex: 26 },
  { id: 'costa_rica', name: 'COSTA RICA', primaryColor: 0x002b7f, frameIndex: 27 },
  { id: 'nigeria', name: 'NIGERIA', primaryColor: 0x008753, frameIndex: 28 },
  { id: 'gana', name: 'GHANA', primaryColor: 0xce1126, frameIndex: 29 },
  { id: 'egito', name: 'EGYPT', primaryColor: 0xce1126, frameIndex: 30 },
  { id: 'camaroes', name: 'CAMEROON', primaryColor: 0x007a5e, frameIndex: 31 }
];

export const COUNTRY_BY_ID = Object.fromEntries(COUNTRIES.map((country) => [country.id, country]));

// Lista alternativa em ordem alfabética pelo nome exibido (COUNTRIES mantém a ordem original do World Cup)
export function sortCountriesByName(countries = COUNTRIES) {
  return [...countries].sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
}

export const COUNTRIES_ALPHABETICAL = sortCountriesByName(COUNTRIES);
