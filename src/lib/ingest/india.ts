/**
 * Is this location in India? Used to keep India jobs only (S0.3 verification, S0.5 normaliser).
 * Matches the country, states, and the cities where most Indian hiring happens.
 */
const INDIA_PLACES = [
  "india", "bharat",
  // Metros and their other names
  "bengaluru", "bangalore", "hyderabad", "secunderabad", "mumbai", "bombay", "navi mumbai", "thane",
  "pune", "chennai", "madras", "gurugram", "gurgaon", "noida", "greater noida", "delhi", "new delhi",
  "ncr", "kolkata", "calcutta",
  // Tier-2 and tier-3 hiring cities
  "ahmedabad", "gandhinagar", "jaipur", "kochi", "cochin", "trivandrum", "thiruvananthapuram",
  "coimbatore", "indore", "chandigarh", "mohali", "bhubaneswar", "nagpur", "lucknow", "vadodara",
  "surat", "mysuru", "mysore", "mangaluru", "mangalore", "visakhapatnam", "vizag", "vijayawada",
  "bhopal", "dehradun", "goa", "panaji", "patna", "ranchi", "guwahati", "nashik", "madurai",
  "tiruchirappalli", "trichy", "hubli", "belgaum", "belagavi", "raipur", "jodhpur", "udaipur",
  "kanpur", "varanasi", "amritsar", "ludhiana", "faridabad", "ghaziabad", "manesar",
  // States
  "karnataka", "maharashtra", "telangana", "tamil nadu", "haryana", "uttar pradesh", "west bengal",
  "gujarat", "rajasthan", "kerala", "andhra pradesh", "madhya pradesh", "odisha", "punjab",
  "uttarakhand", "bihar", "jharkhand", "assam", "chhattisgarh",
];

// Whole-word match, so "Indiana" or "Pune" inside another word don't count.
const INDIA_RE = new RegExp(`(^|[^a-z])(${INDIA_PLACES.map((p) => p.replace(/ /g, "\\s+")).join("|")})([^a-z]|$)`, "i");

// Country codes as some systems give them.
const INDIA_CODES = new Set(["in", "ind"]);

export function isIndiaLocation(...parts: (string | null | undefined)[]): boolean {
  return parts.some((p) => {
    if (!p) return false;
    const text = p.trim();
    if (INDIA_CODES.has(text.toLowerCase())) return true;
    // "Indiana, US" and "Indianapolis" must not match "india".
    if (/indiana|indianapolis/i.test(text) && !/(^|[^a-z])india([^a-z]|$)/i.test(text)) return false;
    return INDIA_RE.test(text);
  });
}

/** Titles that suggest a role open to freshers or early career (segment F). */
export const FRESHER_TITLE_RE =
  /\b(intern(ship)?|graduate|grad|fresher|trainee|apprentice|entry[- ]level|junior|jr\.?|associate (software|engineer|developer|analyst|product)|sde[- ]?(1|i)\b|software engineer[- ]?(1|i)\b|analyst[- ]?(1|i)\b|campus)\b/i;
