/// Live Cloud Run configuration, INR currency formatting, and Indian PIN code lookup.
class GebConfig {
  const GebConfig._();

  static const String backendUrl = String.fromEnvironment(
    'GEB_BACKEND_URL',
    defaultValue: 'https://geb-backend-496850571144.asia-south1.run.app',
  );

  static const String storefrontUrl = String.fromEnvironment(
    'GEB_STOREFRONT_URL',
    defaultValue: 'https://geb-storefront-496850571144.asia-south1.run.app',
  );

  static const String publishableKey = String.fromEnvironment(
    'GEB_PUBLISHABLE_KEY',
    defaultValue:
        'pk_a329bca1731a1f95f80613c44a9a008f53a28d670848b9104d938287740b4081',
  );

  /// Formats an integer INR amount with Indian grouping (`184320 -> ₹1,84,320`).
  static String formatInr(num amount) {
    final rounded = amount.round();
    final negative = rounded < 0;
    final digits = rounded.abs().toString();
    if (digits.length <= 3) {
      return '${negative ? '-' : ''}₹$digits';
    }
    final lastThree = digits.substring(digits.length - 3);
    var rest = digits.substring(0, digits.length - 3);
    final groups = <String>[];
    while (rest.length > 2) {
      groups.insert(0, rest.substring(rest.length - 2));
      rest = rest.substring(0, rest.length - 2);
    }
    if (rest.isNotEmpty) {
      groups.insert(0, rest);
    }
    return '${negative ? '-' : ''}₹${groups.join(',')},$lastThree';
  }

  /// Resolves relative storefront asset URLs (`/looks/...`, `/monsoon.jpg`) to full HTTPS URLs.
  static String resolveAssetUrl(String pathOrUrl) {
    if (pathOrUrl.startsWith('http://') || pathOrUrl.startsWith('https://')) {
      return pathOrUrl;
    }
    final clean = pathOrUrl.startsWith('/') ? pathOrUrl : '/$pathOrUrl';
    return '$storefrontUrl$clean';
  }

  /// Colour-aware 4-angle lookbook URLs matching the Next.js storefront.
  static List<({String url, String label})> lookbookFor(
    String handle, {
    String? colour,
    List<String> explicitImages = const <String>[],
  }) {
    if (explicitImages.isNotEmpty) {
      return <({String url, String label})>[
        for (var i = 0; i < explicitImages.length; i++)
          (url: resolveAssetUrl(explicitImages[i]), label: 'Photo ${i + 1}'),
      ];
    }

    if (handle == 'monsoon-acid-wash-tee') {
      if (colour == 'Ash') {
        return <({String url, String label})>[
          (
            url: resolveAssetUrl('/looks/monsoon-acid-wash-tee-ash-0.webp'),
            label: 'On model',
          ),
          (
            url: resolveAssetUrl('/looks/monsoon-acid-wash-tee-0.webp'),
            label: 'Front',
          ),
          (
            url: resolveAssetUrl('/looks/monsoon-acid-wash-tee-1.webp'),
            label: 'Back',
          ),
          (
            url: resolveAssetUrl('/looks/monsoon-acid-wash-tee-2.webp'),
            label: 'Detail',
          ),
        ];
      }
      if (colour == null || colour == 'Brown') {
        return <({String url, String label})>[
          (
            url: resolveAssetUrl('/looks/monsoon-acid-wash-tee-brown-0.webp'),
            label: 'On model',
          ),
          (
            url: resolveAssetUrl('/looks/monsoon-acid-wash-tee-brown-1.webp'),
            label: 'Front',
          ),
          (
            url: resolveAssetUrl('/looks/monsoon-acid-wash-tee-brown-2.webp'),
            label: 'Back',
          ),
          (
            url: resolveAssetUrl('/looks/monsoon-acid-wash-tee-brown-3.webp'),
            label: 'Detail',
          ),
        ];
      }
    }

    const labels = <String>['Front', 'Back', 'Detail', 'On model'];
    return <({String url, String label})>[
      for (var i = 0; i < 4; i++)
        (url: resolveAssetUrl('/looks/$handle-$i.webp'), label: labels[i]),
    ];
  }

  /// Fast client-side Indian PIN code lookup for city, state, ETA, and COD serviceability.
  static ({
    bool serviceable,
    String city,
    String state,
    String etaLabel,
    bool codAvailable,
  })
  lookupPincode(String rawPin) {
    final pin = rawPin.trim();
    if (!RegExp(r'^[1-9][0-9]{5}$').hasMatch(pin)) {
      return (
        serviceable: false,
        city: '',
        state: '',
        etaLabel: 'Enter a valid 6-digit Indian PIN code',
        codAvailable: false,
      );
    }

    final prefix2 = int.parse(pin.substring(0, 2));
    final prefix3 = int.parse(pin.substring(0, 3));

    if (prefix3 >= 560 && prefix3 <= 562) {
      return (
        serviceable: true,
        city: 'Bengaluru',
        state: 'Karnataka',
        etaLabel: 'Get it in 1–2 business days (Bengaluru express)',
        codAvailable: true,
      );
    }
    if (prefix2 == 11) {
      return (
        serviceable: true,
        city: 'New Delhi',
        state: 'Delhi',
        etaLabel: 'Get it in 2–4 business days',
        codAvailable: true,
      );
    }
    if (prefix3 >= 400 && prefix3 <= 401) {
      return (
        serviceable: true,
        city: 'Mumbai',
        state: 'Maharashtra',
        etaLabel: 'Get it in 2–3 business days',
        codAvailable: true,
      );
    }
    if (prefix3 == 600) {
      return (
        serviceable: true,
        city: 'Chennai',
        state: 'Tamil Nadu',
        etaLabel: 'Get it in 2–3 business days',
        codAvailable: true,
      );
    }
    if (prefix3 == 500) {
      return (
        serviceable: true,
        city: 'Hyderabad',
        state: 'Telangana',
        etaLabel: 'Get it in 2–3 business days',
        codAvailable: true,
      );
    }
    if (prefix3 == 411) {
      return (
        serviceable: true,
        city: 'Pune',
        state: 'Maharashtra',
        etaLabel: 'Get it in 2–4 business days',
        codAvailable: true,
      );
    }
    if (prefix3 == 700) {
      return (
        serviceable: true,
        city: 'Kolkata',
        state: 'West Bengal',
        etaLabel: 'Get it in 3–5 business days',
        codAvailable: true,
      );
    }
    if (prefix3 == 380) {
      return (
        serviceable: true,
        city: 'Ahmedabad',
        state: 'Gujarat',
        etaLabel: 'Get it in 3–5 business days',
        codAvailable: true,
      );
    }

    final stateByFirst = <String, (String, String)>{
      '1': ('Chandigarh', 'Punjab'),
      '2': ('Lucknow', 'Uttar Pradesh'),
      '3': ('Jaipur', 'Rajasthan'),
      '4': ('Nagpur', 'Maharashtra'),
      '5': ('Mysuru', 'Karnataka'),
      '6': ('Kochi', 'Kerala'),
      '7': ('Bhubaneswar', 'Odisha'),
      '8': ('Patna', 'Bihar'),
    };
    final fallback = stateByFirst[pin[0]] ?? ('Bengaluru', 'Karnataka');
    final remotePrefix = prefix2 == 79 || prefix3 == 744 || prefix3 == 682;

    return (
      serviceable: true,
      city: fallback.$1,
      state: fallback.$2,
      etaLabel: remotePrefix
          ? 'Get it in 5–7 business days'
          : 'Get it in 3–5 business days',
      codAvailable: !remotePrefix,
    );
  }
}
