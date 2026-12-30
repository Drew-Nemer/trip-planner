/** What people write after a comma, in place of the full name. */
export const SHORT: Record<string, string> = {
  AL: "Alabama",
  AK: "Alaska",
  AZ: "Arizona",
  AR: "Arkansas",
  CA: "California",
  CO: "Colorado",
  CT: "Connecticut",
  DE: "Delaware",
  FL: "Florida",
  GA: "Georgia",
  HI: "Hawaii",
  ID: "Idaho",
  IL: "Illinois",
  IN: "Indiana",
  IA: "Iowa",
  KS: "Kansas",
  KY: "Kentucky",
  LA: "Louisiana",
  ME: "Maine",
  MD: "Maryland",
  MA: "Massachusetts",
  MI: "Michigan",
  MN: "Minnesota",
  MS: "Mississippi",
  MO: "Missouri",
  MT: "Montana",
  NE: "Nebraska",
  NV: "Nevada",
  NH: "New Hampshire",
  NJ: "New Jersey",
  NM: "New Mexico",
  NY: "New York",
  NC: "North Carolina",
  ND: "North Dakota",
  OH: "Ohio",
  OK: "Oklahoma",
  OR: "Oregon",
  PA: "Pennsylvania",
  RI: "Rhode Island",
  SC: "South Carolina",
  SD: "South Dakota",
  TN: "Tennessee",
  TX: "Texas",
  UT: "Utah",
  VT: "Vermont",
  VA: "Virginia",
  WA: "Washington",
  WV: "West Virginia",
  WI: "Wisconsin",
  WY: "Wyoming",
  DC: "District of Columbia",
  AB: "Alberta",
  BC: "British Columbia",
  MB: "Manitoba",
  NB: "New Brunswick",
  NL: "Newfoundland and Labrador",
  NS: "Nova Scotia",
  NT: "Northwest Territories",
  NU: "Nunavut",
  ON: "Ontario",
  PE: "Prince Edward Island",
  PEI: "Prince Edward Island",
  QC: "Quebec",
  SK: "Saskatchewan",
  YT: "Yukon",
  USA: "United States",
  UK: "United Kingdom",
  UAE: "United Arab Emirates",
};

export const plain = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();

/** "VT", "Vermont", "Qc": the weather service knows all of these by name. */
export function isStateOrProvince(typed: string): boolean {
  const said = plain(typed);
  return Object.entries(SHORT).some(
    ([short, name]) =>
      !COUNTRIES.has(short) &&
      (short.toLowerCase() === said || plain(name) === said),
  );
}

const COUNTRIES = new Set(["USA", "UK", "UAE"]);

/** Is a place in what was typed after its name: "VT", "Québec", "Portugal"? */
export function isWithin(
  place: { admin1?: string; country?: string; country_code?: string },
  within: string,
): boolean {
  const said = plain(within);
  const full = SHORT[within.toUpperCase()]?.toLowerCase();
  return [place.admin1, place.country, place.country_code].some((value) => {
    const name = value && plain(value);
    return name !== undefined && (name === said || name === full);
  });
}
