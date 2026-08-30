import { normalizeStateName, getStateFromPinCode } from './stateUtils';

export interface PincodeLookupResult {
  pincode: string;
  city: string;
  state: string;
  district: string;
  postOffices: string[];
  success: boolean;
  source: 'api' | 'cache' | 'offline_fallback';
  message?: string;
}

// In-memory cache for instant subsequent lookups
const pincodeCache = new Map<string, PincodeLookupResult>();

// Major Indian PIN prefix to City & State lookup for instant, zero-latency offline fallback
const PIN_PREFIX_OFFLINE_MAP: Record<string, { city: string; state: string }> = {
  // Delhi
  '110': { city: 'New Delhi', state: 'Delhi' },
  '11': { city: 'Delhi', state: 'Delhi' },

  // Haryana
  '121': { city: 'Faridabad', state: 'Haryana' },
  '122': { city: 'Gurugram', state: 'Haryana' },
  '124': { city: 'Rohtak', state: 'Haryana' },
  '125': { city: 'Hisar', state: 'Haryana' },
  '131': { city: 'Sonipat', state: 'Haryana' },
  '132': { city: 'Karnal', state: 'Haryana' },
  '133': { city: 'Ambala', state: 'Haryana' },
  '134': { city: 'Panchkula', state: 'Haryana' },

  // Punjab & Chandigarh
  '160': { city: 'Chandigarh', state: 'Chandigarh' },
  '140': { city: 'Mohali', state: 'Punjab' },
  '141': { city: 'Ludhiana', state: 'Punjab' },
  '143': { city: 'Amritsar', state: 'Punjab' },
  '144': { city: 'Jalandhar', state: 'Punjab' },
  '147': { city: 'Patiala', state: 'Punjab' },
  '151': { city: 'Bathinda', state: 'Punjab' },

  // Himachal Pradesh
  '171': { city: 'Shimla', state: 'Himachal Pradesh' },
  '175': { city: 'Mandi', state: 'Himachal Pradesh' },
  '176': { city: 'Dharamshala', state: 'Himachal Pradesh' },
  '177': { city: 'Hamirpur', state: 'Himachal Pradesh' },

  // Jammu & Kashmir & Ladakh
  '180': { city: 'Jammu', state: 'Jammu & Kashmir' },
  '190': { city: 'Srinagar', state: 'Jammu & Kashmir' },
  '194': { city: 'Leh', state: 'Ladakh' },

  // Uttar Pradesh
  '2010': { city: 'Ghaziabad', state: 'Uttar Pradesh' },
  '2013': { city: 'Noida', state: 'Uttar Pradesh' },
  '202': { city: 'Aligarh', state: 'Uttar Pradesh' },
  '208': { city: 'Kanpur', state: 'Uttar Pradesh' },
  '221': { city: 'Varanasi', state: 'Uttar Pradesh' },
  '226': { city: 'Lucknow', state: 'Uttar Pradesh' },
  '248': { city: 'Dehradun', state: 'Uttarakhand' },
  '249': { city: 'Haridwar', state: 'Uttarakhand' },
  '263': { city: 'Nainital', state: 'Uttarakhand' },
  '281': { city: 'Mathura', state: 'Uttar Pradesh' },
  '282': { city: 'Agra', state: 'Uttar Pradesh' },

  // Rajasthan
  '302': { city: 'Jaipur', state: 'Rajasthan' },
  '301': { city: 'Alwar', state: 'Rajasthan' },
  '305': { city: 'Ajmer', state: 'Rajasthan' },
  '313': { city: 'Udaipur', state: 'Rajasthan' },
  '324': { city: 'Kota', state: 'Rajasthan' },
  '342': { city: 'Jodhpur', state: 'Rajasthan' },
  '334': { city: 'Bikaner', state: 'Rajasthan' },

  // Gujarat
  '380': { city: 'Ahmedabad', state: 'Gujarat' },
  '382': { city: 'Gandhinagar', state: 'Gujarat' },
  '390': { city: 'Vadodara', state: 'Gujarat' },
  '395': { city: 'Surat', state: 'Gujarat' },
  '360': { city: 'Rajkot', state: 'Gujarat' },
  '361': { city: 'Jamnagar', state: 'Gujarat' },
  '364': { city: 'Bhavnagar', state: 'Gujarat' },

  // Maharashtra & Goa
  '400': { city: 'Mumbai', state: 'Maharashtra' },
  '401': { city: 'Thane', state: 'Maharashtra' },
  '403': { city: 'Panaji', state: 'Goa' },
  '411': { city: 'Pune', state: 'Maharashtra' },
  '412': { city: 'Pune Rural', state: 'Maharashtra' },
  '413': { city: 'Solapur', state: 'Maharashtra' },
  '414': { city: 'Ahmednagar', state: 'Maharashtra' },
  '415': { city: 'Satara', state: 'Maharashtra' },
  '416': { city: 'Kolhapur', state: 'Maharashtra' },
  '421': { city: 'Kalyan', state: 'Maharashtra' },
  '422': { city: 'Nashik', state: 'Maharashtra' },
  '431': { city: 'Chhatrapati Sambhajinagar', state: 'Maharashtra' },
  '440': { city: 'Nagpur', state: 'Maharashtra' },
  '444': { city: 'Amravati', state: 'Maharashtra' },

  // Madhya Pradesh & Chhattisgarh
  '452': { city: 'Indore', state: 'Madhya Pradesh' },
  '462': { city: 'Bhopal', state: 'Madhya Pradesh' },
  '474': { city: 'Gwalior', state: 'Madhya Pradesh' },
  '482': { city: 'Jabalpur', state: 'Madhya Pradesh' },
  '490': { city: 'Bhilai', state: 'Chhattisgarh' },
  '492': { city: 'Raipur', state: 'Chhattisgarh' },
  '495': { city: 'Bilaspur', state: 'Chhattisgarh' },

  // Andhra Pradesh & Telangana
  '500': { city: 'Hyderabad', state: 'Telangana' },
  '501': { city: 'Ranga Reddy', state: 'Telangana' },
  '505': { city: 'Karimnagar', state: 'Telangana' },
  '506': { city: 'Warangal', state: 'Telangana' },
  '517': { city: 'Tirupati', state: 'Andhra Pradesh' },
  '520': { city: 'Vijayawada', state: 'Andhra Pradesh' },
  '522': { city: 'Guntur', state: 'Andhra Pradesh' },
  '530': { city: 'Visakhapatnam', state: 'Andhra Pradesh' },

  // Karnataka
  '560': { city: 'Bengaluru', state: 'Karnataka' },
  '562': { city: 'Bengaluru Rural', state: 'Karnataka' },
  '570': { city: 'Mysuru', state: 'Karnataka' },
  '574': { city: 'Mangaluru', state: 'Karnataka' },
  '575': { city: 'Mangaluru', state: 'Karnataka' },
  '576': { city: 'Udupi', state: 'Karnataka' },
  '577': { city: 'Shivamogga', state: 'Karnataka' },
  '580': { city: 'Hubballi-Dharwad', state: 'Karnataka' },
  '583': { city: 'Ballari', state: 'Karnataka' },
  '585': { city: 'Kalaburagi', state: 'Karnataka' },
  '586': { city: 'Vijayapura', state: 'Karnataka' },
  '590': { city: 'Belagavi', state: 'Karnataka' },

  // Tamil Nadu & Puducherry
  '600': { city: 'Chennai', state: 'Tamil Nadu' },
  '602': { city: 'Tiruvallur', state: 'Tamil Nadu' },
  '603': { city: 'Kanchipuram', state: 'Tamil Nadu' },
  '605': { city: 'Puducherry', state: 'Puducherry' },
  '620': { city: 'Tiruchirappalli', state: 'Tamil Nadu' },
  '625': { city: 'Madurai', state: 'Tamil Nadu' },
  '627': { city: 'Tirunelveli', state: 'Tamil Nadu' },
  '628': { city: 'Thoothukudi', state: 'Tamil Nadu' },
  '629': { city: 'Kanyakumari', state: 'Tamil Nadu' },
  '636': { city: 'Salem', state: 'Tamil Nadu' },
  '638': { city: 'Erode', state: 'Tamil Nadu' },
  '641': { city: 'Coimbatore', state: 'Tamil Nadu' },

  // Kerala
  '670': { city: 'Kannur', state: 'Kerala' },
  '673': { city: 'Kozhikode', state: 'Kerala' },
  '676': { city: 'Malappuram', state: 'Kerala' },
  '678': { city: 'Palakkad', state: 'Kerala' },
  '680': { city: 'Thrissur', state: 'Kerala' },
  '682': { city: 'Kochi', state: 'Kerala' },
  '683': { city: 'Aluva', state: 'Kerala' },
  '686': { city: 'Kottayam', state: 'Kerala' },
  '688': { city: 'Alappuzha', state: 'Kerala' },
  '691': { city: 'Kollam', state: 'Kerala' },
  '695': { city: 'Thiruvananthapuram', state: 'Kerala' },

  // West Bengal, Odisha, North East, Bihar, Jharkhand
  '700': { city: 'Kolkata', state: 'West Bengal' },
  '711': { city: 'Howrah', state: 'West Bengal' },
  '721': { city: 'Midnapore', state: 'West Bengal' },
  '734': { city: 'Siliguri', state: 'West Bengal' },
  '737': { city: 'Gangtok', state: 'Sikkim' },
  '751': { city: 'Bhubaneswar', state: 'Odisha' },
  '753': { city: 'Cuttack', state: 'Odisha' },
  '769': { city: 'Rourkela', state: 'Odisha' },
  '781': { city: 'Guwahati', state: 'Assam' },
  '786': { city: 'Dibrugarh', state: 'Assam' },
  '791': { city: 'Itanagar', state: 'Arunachal Pradesh' },
  '793': { city: 'Shillong', state: 'Meghalaya' },
  '795': { city: 'Imphal', state: 'Manipur' },
  '796': { city: 'Aizawl', state: 'Mizoram' },
  '797': { city: 'Kohima', state: 'Nagaland' },
  '799': { city: 'Agartala', state: 'Tripura' },
  '800': { city: 'Patna', state: 'Bihar' },
  '812': { city: 'Bhagalpur', state: 'Bihar' },
  '823': { city: 'Gaya', state: 'Bihar' },
  '826': { city: 'Dhanbad', state: 'Jharkhand' },
  '831': { city: 'Jamshedpur', state: 'Jharkhand' },
  '834': { city: 'Ranchi', state: 'Jharkhand' },
  '842': { city: 'Muzaffarpur', state: 'Bihar' }
};

/**
 * Format city/district name to Title Case cleanly
 */
function cleanCityName(raw: string): string {
  if (!raw) return '';
  return raw
    .trim()
    .toLowerCase()
    .split(/[\s-]+/)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/**
 * Get offline fallback state & city based on PIN prefix
 */
function getOfflinePincodeFallback(cleanPin: string): PincodeLookupResult {
  // Check 4-digit prefix, then 3-digit, then 2-digit
  for (const len of [4, 3, 2]) {
    const prefix = cleanPin.slice(0, len);
    if (PIN_PREFIX_OFFLINE_MAP[prefix]) {
      const entry = PIN_PREFIX_OFFLINE_MAP[prefix];
      return {
        pincode: cleanPin,
        city: entry.city,
        state: entry.state,
        district: entry.city,
        postOffices: [entry.city],
        success: true,
        source: 'offline_fallback'
      };
    }
  }

  // Fallback to state range
  const stateFromRange = getStateFromPinCode(cleanPin) || 'Karnataka';
  return {
    pincode: cleanPin,
    city: '',
    state: stateFromRange,
    district: '',
    postOffices: [],
    success: true,
    source: 'offline_fallback'
  };
}

/**
 * Perform lookup for Indian 6-digit PIN code.
 * Uses local in-memory cache, Postal PIN API (https://api.postalpincode.in),
 * and offline fallback dictionary.
 */
export async function lookupIndianPincode(pincode: string): Promise<PincodeLookupResult> {
  const cleanPin = pincode.replace(/[^0-9]/g, '');

  if (cleanPin.length !== 6) {
    return {
      pincode: cleanPin,
      city: '',
      state: '',
      district: '',
      postOffices: [],
      success: false,
      source: 'offline_fallback',
      message: 'Please enter a valid 6-digit Indian PIN code.'
    };
  }

  // Check in-memory cache
  if (pincodeCache.has(cleanPin)) {
    return pincodeCache.get(cleanPin)!;
  }

  // Check sessionStorage cache if in browser
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      const stored = sessionStorage.getItem(`pin_${cleanPin}`);
      if (stored) {
        const parsed: PincodeLookupResult = JSON.parse(stored);
        pincodeCache.set(cleanPin, parsed);
        return parsed;
      }
    }
  } catch (e) {
    // Ignore storage parse error
  }

  // Attempt API lookup with 3.5s timeout
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3500);

    const response = await fetch(`https://api.postalpincode.in/pincode/${cleanPin}`, {
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    if (response.ok) {
      const data = await response.json();
      if (Array.isArray(data) && data[0] && data[0].Status === 'Success' && Array.isArray(data[0].PostOffice) && data[0].PostOffice.length > 0) {
        const postOffices = data[0].PostOffice;
        const firstPo = postOffices[0];
        
        // Find best city/district name
        const rawDistrict = firstPo.District || firstPo.Division || firstPo.Name || '';
        const rawState = firstPo.State || '';
        const normalizedState = normalizeStateName(rawState) || getStateFromPinCode(cleanPin) || rawState;
        const formattedCity = cleanCityName(rawDistrict);

        const poNames = postOffices.map((po: any) => po.Name).filter(Boolean);

        const result: PincodeLookupResult = {
          pincode: cleanPin,
          city: formattedCity,
          state: normalizedState,
          district: formattedCity,
          postOffices: poNames,
          success: true,
          source: 'api'
        };

        // Cache result
        pincodeCache.set(cleanPin, result);
        try {
          if (typeof window !== 'undefined' && window.sessionStorage) {
            sessionStorage.setItem(`pin_${cleanPin}`, JSON.stringify(result));
          }
        } catch {}

        return result;
      }
    }
  } catch (err) {
    // Network failure, CORS, or timeout -> fall back to offline dictionary
    console.debug('Postal PIN API fetch skipped or timed out, using offline mapper:', err);
  }

  // Fallback to offline mapper
  const fallbackResult = getOfflinePincodeFallback(cleanPin);
  pincodeCache.set(cleanPin, fallbackResult);
  return fallbackResult;
}
