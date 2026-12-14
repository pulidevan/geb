import { estimateDelivery, type DeliveryEstimate } from "./delivery"

export const INDIAN_STATES = [
  "Andaman and Nicobar Islands",
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chandigarh",
  "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jammu and Kashmir",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Ladakh",
  "Lakshadweep",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Puducherry",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
] as const

const PREFIX3_LOOKUP: Record<string, { city: string; state: string }> = {
  "110": { city: "New Delhi", state: "Delhi" },
  "121": { city: "Faridabad", state: "Haryana" },
  "122": { city: "Gurugram", state: "Haryana" },
  "141": { city: "Ludhiana", state: "Punjab" },
  "143": { city: "Amritsar", state: "Punjab" },
  "160": { city: "Chandigarh", state: "Chandigarh" },
  "171": { city: "Shimla", state: "Himachal Pradesh" },
  "180": { city: "Jammu", state: "Jammu and Kashmir" },
  "190": { city: "Srinagar", state: "Jammu and Kashmir" },
  "194": { city: "Leh", state: "Ladakh" },
  "201": { city: "Noida", state: "Uttar Pradesh" },
  "208": { city: "Kanpur", state: "Uttar Pradesh" },
  "221": { city: "Varanasi", state: "Uttar Pradesh" },
  "226": { city: "Lucknow", state: "Uttar Pradesh" },
  "248": { city: "Dehradun", state: "Uttarakhand" },
  "282": { city: "Agra", state: "Uttar Pradesh" },
  "302": { city: "Jaipur", state: "Rajasthan" },
  "313": { city: "Udaipur", state: "Rajasthan" },
  "342": { city: "Jodhpur", state: "Rajasthan" },
  "360": { city: "Rajkot", state: "Gujarat" },
  "380": { city: "Ahmedabad", state: "Gujarat" },
  "390": { city: "Vadodara", state: "Gujarat" },
  "395": { city: "Surat", state: "Gujarat" },
  "400": { city: "Mumbai", state: "Maharashtra" },
  "403": { city: "Panaji", state: "Goa" },
  "411": { city: "Pune", state: "Maharashtra" },
  "422": { city: "Nashik", state: "Maharashtra" },
  "440": { city: "Nagpur", state: "Maharashtra" },
  "452": { city: "Indore", state: "Madhya Pradesh" },
  "462": { city: "Bhopal", state: "Madhya Pradesh" },
  "492": { city: "Raipur", state: "Chhattisgarh" },
  "500": { city: "Hyderabad", state: "Telangana" },
  "520": { city: "Vijayawada", state: "Andhra Pradesh" },
  "530": { city: "Visakhapatnam", state: "Andhra Pradesh" },
  "560": { city: "Bengaluru", state: "Karnataka" },
  "570": { city: "Mysuru", state: "Karnataka" },
  "575": { city: "Mangaluru", state: "Karnataka" },
  "600": { city: "Chennai", state: "Tamil Nadu" },
  "605": { city: "Puducherry", state: "Puducherry" },
  "625": { city: "Madurai", state: "Tamil Nadu" },
  "641": { city: "Coimbatore", state: "Tamil Nadu" },
  "673": { city: "Kozhikode", state: "Kerala" },
  "682": { city: "Kochi", state: "Kerala" },
  "695": { city: "Thiruvananthapuram", state: "Kerala" },
  "700": { city: "Kolkata", state: "West Bengal" },
  "744": { city: "Port Blair", state: "Andaman and Nicobar Islands" },
  "751": { city: "Bhubaneswar", state: "Odisha" },
  "781": { city: "Guwahati", state: "Assam" },
  "793": { city: "Shillong", state: "Meghalaya" },
  "795": { city: "Imphal", state: "Manipur" },
  "796": { city: "Aizawl", state: "Mizoram" },
  "797": { city: "Kohima", state: "Nagaland" },
  "799": { city: "Agartala", state: "Tripura" },
  "800": { city: "Patna", state: "Bihar" },
  "831": { city: "Jamshedpur", state: "Jharkhand" },
  "834": { city: "Ranchi", state: "Jharkhand" },
}

const CIRCLE2_STATE: Record<string, { city?: string; state: string }> = {
  "11": { city: "New Delhi", state: "Delhi" },
  "12": { state: "Haryana" },
  "13": { state: "Haryana" },
  "14": { state: "Punjab" },
  "15": { state: "Punjab" },
  "16": { city: "Chandigarh", state: "Chandigarh" },
  "17": { state: "Himachal Pradesh" },
  "18": { state: "Jammu and Kashmir" },
  "19": { state: "Jammu and Kashmir" },
  "20": { state: "Uttar Pradesh" },
  "21": { state: "Uttar Pradesh" },
  "22": { state: "Uttar Pradesh" },
  "23": { state: "Uttar Pradesh" },
  "24": { state: "Uttar Pradesh" },
  "25": { state: "Uttar Pradesh" },
  "26": { state: "Uttarakhand" },
  "27": { state: "Uttar Pradesh" },
  "28": { state: "Uttar Pradesh" },
  "30": { state: "Rajasthan" },
  "31": { state: "Rajasthan" },
  "32": { state: "Rajasthan" },
  "33": { state: "Rajasthan" },
  "34": { state: "Rajasthan" },
  "36": { state: "Gujarat" },
  "37": { state: "Gujarat" },
  "38": { state: "Gujarat" },
  "39": { state: "Gujarat" },
  "40": { city: "Mumbai", state: "Maharashtra" },
  "41": { state: "Maharashtra" },
  "42": { state: "Maharashtra" },
  "43": { state: "Maharashtra" },
  "44": { state: "Maharashtra" },
  "45": { state: "Madhya Pradesh" },
  "46": { state: "Madhya Pradesh" },
  "47": { state: "Madhya Pradesh" },
  "48": { state: "Madhya Pradesh" },
  "49": { state: "Chhattisgarh" },
  "50": { state: "Telangana" },
  "51": { state: "Andhra Pradesh" },
  "52": { state: "Andhra Pradesh" },
  "53": { state: "Andhra Pradesh" },
  "56": { city: "Bengaluru", state: "Karnataka" },
  "57": { state: "Karnataka" },
  "58": { state: "Karnataka" },
  "59": { state: "Karnataka" },
  "60": { city: "Chennai", state: "Tamil Nadu" },
  "61": { state: "Tamil Nadu" },
  "62": { state: "Tamil Nadu" },
  "63": { state: "Tamil Nadu" },
  "64": { state: "Tamil Nadu" },
  "67": { state: "Kerala" },
  "68": { state: "Kerala" },
  "69": { state: "Kerala" },
  "70": { city: "Kolkata", state: "West Bengal" },
  "71": { state: "West Bengal" },
  "72": { state: "West Bengal" },
  "73": { state: "West Bengal" },
  "74": { state: "West Bengal" },
  "75": { state: "Odisha" },
  "76": { state: "Odisha" },
  "77": { state: "Odisha" },
  "78": { state: "Assam" },
  "79": { state: "Meghalaya" },
  "80": { state: "Bihar" },
  "81": { state: "Bihar" },
  "82": { state: "Jharkhand" },
  "83": { state: "Jharkhand" },
  "84": { state: "Bihar" },
  "85": { state: "Bihar" },
}

export type PincodeLookup = {
  valid: boolean
  city: string
  state: string
  estimate: DeliveryEstimate | null
}

export function lookupIndianPincode(rawPin: string): PincodeLookup {
  const pin = rawPin.replace(/\D/g, "").slice(0, 6)
  if (pin.length !== 6) {
    return { valid: false, city: "", state: "", estimate: null }
  }

  const estimate = estimateDelivery(pin)
  const hit3 = PREFIX3_LOOKUP[pin.slice(0, 3)]
  const hit2 = CIRCLE2_STATE[pin.slice(0, 2)]

  return {
    valid: estimate.serviceable,
    city: hit3?.city ?? hit2?.city ?? "",
    state: hit3?.state ?? hit2?.state ?? "",
    estimate,
  }
}

export function normalizeDigits10(raw: string): string {
  const digits = raw.replace(/\D/g, "")
  if (digits.length === 12 && digits.startsWith("91")) {
    return digits.slice(2)
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    return digits.slice(1)
  }
  return digits.slice(0, 10)
}

export function isValidIndianMobile(raw: string): boolean {
  return /^[6-9][0-9]{9}$/.test(normalizeDigits10(raw))
}

export function isValidGstin(raw: string): boolean {
  const cleaned = raw.trim().toUpperCase()
  if (!cleaned) {
    return true
  }
  return /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(cleaned)
}
