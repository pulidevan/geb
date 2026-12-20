const List<String> kGebSizeOrder = <String>[
  'XS',
  'S',
  'M',
  'L',
  'XL',
  'XXL',
  '3XL',
  'One Size',
];

class StorePolicies {
  const StorePolicies({
    this.returnWindowDays = 7,
    this.shippingRate = 79,
    this.freeShippingThreshold = 999,
    this.codEnabled = true,
    this.codFee = 49,
    this.codMaxOrderValue = 10000,
  });

  final int returnWindowDays;
  final int shippingRate;
  final int freeShippingThreshold;
  final bool codEnabled;
  final int codFee;
  final int codMaxOrderValue;

  factory StorePolicies.fromMetadata(Map<String, Object?>? meta) {
    if (meta == null) return const StorePolicies();
    int readInt(String key, int fallback) {
      final raw = meta[key];
      if (raw is num) return raw.round();
      if (raw is String) return int.tryParse(raw) ?? fallback;
      return fallback;
    }

    return StorePolicies(
      returnWindowDays: readInt('return_window_days', 7),
      shippingRate: readInt('shipping_rate', 79),
      freeShippingThreshold: readInt('free_shipping_threshold', 999),
      codEnabled: meta['cod_enabled'] != false,
      codFee: readInt('cod_fee', 49),
      codMaxOrderValue: readInt('cod_max_order_value', 10000),
    );
  }
}

class GebColour {
  const GebColour({required this.name, required this.hex});

  final String name;
  final String hex;
}

class GebVariant {
  const GebVariant({
    required this.id,
    required this.size,
    required this.colour,
    required this.sku,
    required this.price,
    required this.mrp,
    required this.stock,
  });

  final String id;
  final String size;
  final String colour;
  final String? sku;
  final int price;
  final int mrp;
  final int stock;
}

class GebCategoryRef {
  const GebCategoryRef({required this.name, required this.handle});

  final String name;
  final String handle;
}

class GebProduct {
  const GebProduct({
    required this.id,
    required this.handle,
    required this.title,
    required this.description,
    required this.fit,
    required this.fabric,
    required this.gsm,
    required this.hsn,
    required this.story,
    required this.washCare,
    required this.modelInfo,
    required this.badge,
    required this.rating,
    required this.reviewCount,
    required this.category,
    required this.collections,
    required this.colours,
    required this.sizes,
    required this.variants,
    required this.price,
    required this.mrp,
    required this.discountPercent,
    required this.inStock,
    required this.images,
  });

  final String id;
  final String handle;
  final String title;
  final String description;
  final String fit;
  final String fabric;
  final int? gsm;
  final String? hsn;
  final String story;
  final String washCare;
  final String? modelInfo;
  final String? badge;
  final double rating;
  final int reviewCount;
  final GebCategoryRef? category;
  final List<String> collections;
  final List<GebColour> colours;
  final List<String> sizes;
  final List<GebVariant> variants;
  final int price;
  final int mrp;
  final int discountPercent;
  final bool inStock;
  final List<String> images;

  GebVariant? variantFor(String colour, String size) {
    for (final v in variants) {
      if (v.colour == colour && v.size == size) return v;
    }
    return null;
  }

  Map<String, int> stockForColour(String colour) {
    return <String, int>{
      for (final size in sizes) size: variantFor(colour, size)?.stock ?? 0,
    };
  }

  GebProduct withReviewSummary({required double rating, required int count}) {
    return GebProduct(
      id: id,
      handle: handle,
      title: title,
      description: description,
      fit: fit,
      fabric: fabric,
      gsm: gsm,
      hsn: hsn,
      story: story,
      washCare: washCare,
      modelInfo: modelInfo,
      badge: badge,
      rating: rating,
      reviewCount: count,
      category: category,
      collections: collections,
      colours: colours,
      sizes: sizes,
      variants: variants,
      price: price,
      mrp: mrp,
      discountPercent: discountPercent,
      inStock: inStock,
      images: images,
    );
  }

  factory GebProduct.fromMedusaJson(Map<String, Object?> p) {
    final meta =
        (p['metadata'] as Map<Object?, Object?>?)?.cast<String, Object?>() ??
        const <String, Object?>{};
    String readStr(Object? v, [String fallback = '']) =>
        v is String ? v : fallback;
    int readInt(Object? v, [int fallback = 0]) {
      if (v is num) return v.round();
      if (v is String) return num.tryParse(v)?.round() ?? fallback;
      return fallback;
    }

    final productMrp = readInt(meta['mrp']);
    final rawVariants = (p['variants'] as List<Object?>?) ?? const <Object?>[];
    final variants = <GebVariant>[];

    for (final rv in rawVariants) {
      if (rv is! Map<Object?, Object?>) continue;
      final vm = rv.cast<String, Object?>();
      final vMeta =
          (vm['metadata'] as Map<Object?, Object?>?)?.cast<String, Object?>() ??
          const <String, Object?>{};
      final calc = (vm['calculated_price'] as Map<Object?, Object?>?)
          ?.cast<String, Object?>();
      final opts = (vm['options'] as List<Object?>?) ?? const <Object?>[];

      String optVal(String title) {
        for (final ro in opts) {
          if (ro is! Map<Object?, Object?>) continue;
          final om = ro.cast<String, Object?>();
          final optObj = (om['option'] as Map<Object?, Object?>?)
              ?.cast<String, Object?>();
          if (optObj != null && optObj['title'] == title) {
            return readStr(om['value']);
          }
        }
        return '';
      }

      final price = readInt(calc?['calculated_amount']);
      final mrpVal = readInt(vMeta['mrp'], productMrp);
      variants.add(
        GebVariant(
          id: readStr(vm['id']),
          size: optVal('Size'),
          colour: optVal('Colour'),
          sku: vm['sku'] is String ? vm['sku'] as String : null,
          price: price,
          mrp: mrpVal > 0 ? mrpVal : price,
          stock: readInt(vm['inventory_quantity']),
        ),
      );
    }

    final colours = <GebColour>[];
    final rawColours = readStr(meta['colours']);
    for (final pair in rawColours.split(',')) {
      final trimmed = pair.trim();
      if (trimmed.isEmpty) continue;
      final parts = trimmed.split(':');
      colours.add(
        GebColour(name: parts[0], hex: parts.length > 1 ? parts[1] : '#8A8780'),
      );
    }
    if (colours.isEmpty) {
      final distinct = <String>{for (final v in variants) v.colour}
        ..removeWhere((c) => c.isEmpty);
      for (final name in distinct) {
        colours.add(GebColour(name: name, hex: '#8A8780'));
      }
    }

    final sizeSet = <String>{
      for (final v in variants)
        if (v.size.isNotEmpty) v.size,
    };
    final sizes = sizeSet.toList()
      ..sort(
        (a, b) => kGebSizeOrder.indexOf(a).compareTo(kGebSizeOrder.indexOf(b)),
      );

    final minPrice = variants.isEmpty
        ? 0
        : variants.map((v) => v.price).reduce((a, b) => a < b ? a : b);
    final mrp =
        variants
            .where((v) => v.price == minPrice)
            .map((v) => v.mrp)
            .firstOrNull ??
        productMrp;
    final discount = mrp > minPrice && mrp > 0
        ? (((mrp - minPrice) / mrp) * 100).round()
        : 0;

    GebCategoryRef? catRef;
    final rawCats = (p['categories'] as List<Object?>?) ?? const <Object?>[];
    if (rawCats.isNotEmpty && rawCats.first is Map<Object?, Object?>) {
      final cm = (rawCats.first as Map<Object?, Object?>)
          .cast<String, Object?>();
      catRef = GebCategoryRef(
        name: readStr(cm['name']),
        handle: readStr(cm['handle']),
      );
    }

    final explicitImages = <String>[];
    if (p['thumbnail'] is String && (p['thumbnail'] as String).isNotEmpty) {
      explicitImages.add(p['thumbnail'] as String);
    }
    final rawImgs = (p['images'] as List<Object?>?) ?? const <Object?>[];
    for (final img in rawImgs) {
      if (img is Map<Object?, Object?> && img['url'] is String) {
        final u = img['url'] as String;
        if (u.isNotEmpty && !explicitImages.contains(u)) {
          explicitImages.add(u);
        }
      }
    }

    final gsmInt = readInt(meta['gsm']);

    return GebProduct(
      id: readStr(p['id']),
      handle: readStr(p['handle']),
      title: readStr(p['title']),
      description: readStr(p['description']),
      fit: readStr(meta['fit'], 'Regular'),
      fabric: readStr(meta['fabric']),
      gsm: gsmInt > 0 ? gsmInt : null,
      hsn: readStr(meta['hsn_code']).isEmpty ? null : readStr(meta['hsn_code']),
      story: readStr(meta['design_story']),
      washCare: readStr(meta['wash_care']),
      modelInfo: readStr(meta['model_info']).isEmpty
          ? null
          : readStr(meta['model_info']),
      badge: readStr(meta['badge']).isEmpty ? null : readStr(meta['badge']),
      rating: (meta['rating'] is num)
          ? (meta['rating'] as num).toDouble()
          : 4.5,
      reviewCount: readInt(meta['review_count']),
      category: catRef,
      collections: readStr(meta['collections'])
          .split(',')
          .map((s) => s.trim())
          .where((s) => s.isNotEmpty)
          .toList(),
      colours: colours,
      sizes: sizes,
      variants: variants,
      price: minPrice,
      mrp: mrp,
      discountPercent: discount,
      inStock: variants.any((v) => v.stock > 0),
      images: explicitImages,
    );
  }
}

class GebProductReview {
  const GebProductReview({
    required this.id,
    required this.authorName,
    required this.rating,
    required this.title,
    required this.body,
    required this.fitFeedback,
    required this.verifiedBuyer,
    required this.createdAt,
  });

  final String id;
  final String authorName;
  final int rating;
  final String title;
  final String body;
  final String fitFeedback;
  final bool verifiedBuyer;
  final String createdAt;

  factory GebProductReview.fromJson(Map<String, Object?> json) {
    return GebProductReview(
      id: (json['id'] as String?) ?? '',
      authorName: (json['author_name'] as String?) ?? 'GEB Shopper',
      rating: (json['rating'] is num) ? (json['rating'] as num).round() : 5,
      title: (json['title'] as String?) ?? '',
      body: (json['body'] as String?) ?? '',
      fitFeedback: (json['fit_feedback'] as String?) ?? 'true',
      verifiedBuyer: json['verified_buyer'] == true,
      createdAt: (json['created_at'] as String?) ?? '',
    );
  }
}

class GebCartLine {
  const GebCartLine({
    required this.id,
    required this.variantId,
    required this.productHandle,
    required this.title,
    required this.subtitle,
    required this.colour,
    required this.size,
    required this.quantity,
    required this.unitPrice,
    required this.lineTotal,
  });

  final String id;
  final String variantId;
  final String productHandle;
  final String title;
  final String subtitle;
  final String colour;
  final String size;
  final int quantity;
  final int unitPrice;
  final int lineTotal;
}

class GebCart {
  const GebCart({
    required this.id,
    required this.lines,
    required this.itemSubtotal,
    required this.discountTotal,
    required this.shippingTotal,
    required this.total,
    required this.promoCodes,
  });

  final String id;
  final List<GebCartLine> lines;
  final int itemSubtotal;
  final int discountTotal;
  final int shippingTotal;
  final int total;
  final List<String> promoCodes;

  int get itemCount => lines.fold<int>(0, (sum, l) => sum + l.quantity);

  factory GebCart.fromMedusaJson(Map<String, Object?> cart) {
    int readInt(Object? v) {
      if (v is num) return v.round();
      if (v is String) return num.tryParse(v)?.round() ?? 0;
      return 0;
    }

    final rawItems = (cart['items'] as List<Object?>?) ?? const <Object?>[];
    final lines = <GebCartLine>[];

    for (final ri in rawItems) {
      if (ri is! Map<Object?, Object?>) continue;
      final im = ri.cast<String, Object?>();
      final variant = (im['variant'] as Map<Object?, Object?>?)
          ?.cast<String, Object?>();
      final product =
          (im['product'] as Map<Object?, Object?>?)?.cast<String, Object?>() ??
          (variant?['product'] as Map<Object?, Object?>?)
              ?.cast<String, Object?>();
      final subtitle =
          (im['variant_title'] as String?) ?? (im['subtitle'] as String?) ?? '';
      final parts = subtitle.split('/').map((e) => e.trim()).toList();
      final size = parts.isNotEmpty ? parts.first : '';
      final colour = parts.length > 1 ? parts[1] : '';
      final qty = readInt(im['quantity']);
      final unit = readInt(im['unit_price']);
      final total = readInt(im['total']);

      lines.add(
        GebCartLine(
          id: (im['id'] as String?) ?? '',
          variantId: (im['variant_id'] as String?) ?? '',
          productHandle:
              (product?['handle'] as String?) ??
              (im['product_handle'] as String?) ??
              '',
          title:
              (im['product_title'] as String?) ??
              (im['title'] as String?) ??
              'GEB Piece',
          subtitle: subtitle,
          colour: colour,
          size: size,
          quantity: qty > 0 ? qty : 1,
          unitPrice: unit,
          lineTotal: total > 0 ? total : unit * (qty > 0 ? qty : 1),
        ),
      );
    }

    final rawPromos =
        (cart['promotions'] as List<Object?>?) ?? const <Object?>[];
    final codes = <String>[];
    for (final rp in rawPromos) {
      if (rp is Map<Object?, Object?> && rp['code'] is String) {
        codes.add(rp['code'] as String);
      }
    }

    final itemSub = readInt(cart['item_subtotal']);
    final fallbackSub = lines.fold<int>(
      0,
      (s, l) => s + l.unitPrice * l.quantity,
    );

    return GebCart(
      id: (cart['id'] as String?) ?? '',
      lines: lines,
      itemSubtotal: itemSub > 0 ? itemSub : fallbackSub,
      discountTotal: readInt(cart['discount_total']),
      shippingTotal: readInt(cart['shipping_total']),
      total: readInt(cart['total']) > 0 ? readInt(cart['total']) : fallbackSub,
      promoCodes: codes,
    );
  }
}

class ConciergeProductPick {
  const ConciergeProductPick({
    required this.handle,
    required this.title,
    required this.fit,
    required this.gsm,
    required this.price,
    required this.mrp,
    required this.colour,
    required this.swatchHex,
  });

  final String handle;
  final String title;
  final String fit;
  final int gsm;
  final int price;
  final int mrp;
  final String colour;
  final String swatchHex;

  factory ConciergeProductPick.fromJson(Map<String, Object?> json) {
    int readInt(Object? v) => v is num ? v.round() : 0;
    return ConciergeProductPick(
      handle: (json['handle'] as String?) ?? '',
      title: (json['title'] as String?) ?? '',
      fit: (json['fit'] as String?) ?? 'Oversized',
      gsm: readInt(json['gsm']),
      price: readInt(json['price']),
      mrp: readInt(json['mrp']),
      colour: (json['colour'] as String?) ?? 'Black',
      swatchHex: (json['swatchHex'] as String?) ?? '#111111',
    );
  }
}

class ConciergeTurn {
  const ConciergeTurn({
    required this.role,
    required this.content,
    this.picks = const <ConciergeProductPick>[],
  });

  final String role; // 'user' | 'assistant'
  final String content;
  final List<ConciergeProductPick> picks;
}

class GebOrderTimelineStep {
  const GebOrderTimelineStep({
    required this.label,
    required this.detail,
    required this.state,
  });

  final String label;
  final String detail;
  final String state; // 'done' | 'current' | 'upcoming'

  factory GebOrderTimelineStep.fromJson(Map<String, Object?> json) {
    return GebOrderTimelineStep(
      label: (json['label'] as String?) ?? '',
      detail: (json['detail'] as String?) ?? '',
      state: (json['state'] as String?) ?? 'upcoming',
    );
  }
}

class GebOrderLine {
  const GebOrderLine({
    required this.id,
    required this.title,
    required this.handle,
    required this.size,
    required this.colour,
    required this.quantity,
    required this.total,
  });

  final String id;
  final String title;
  final String handle;
  final String size;
  final String colour;
  final int quantity;
  final int total;

  factory GebOrderLine.fromJson(Map<String, Object?> json) {
    int readInt(Object? v) => v is num ? v.round() : 0;
    return GebOrderLine(
      id: (json['id'] as String?) ?? '',
      title: (json['title'] as String?) ?? '',
      handle: (json['handle'] as String?) ?? '',
      size: (json['size'] as String?) ?? '',
      colour: (json['colour'] as String?) ?? '',
      quantity: readInt(json['quantity']),
      total: readInt(json['total']),
    );
  }
}

class GebOrderSummary {
  const GebOrderSummary({
    required this.id,
    required this.orderNumber,
    required this.createdAt,
    required this.status,
    required this.paymentMethod,
    required this.paymentStatus,
    required this.estimatedDelivery,
    required this.total,
    required this.deliveryFee,
    required this.codFee,
    required this.discountTotal,
    required this.awb,
    required this.courier,
    required this.shippingName,
    required this.shippingPhone,
    required this.shippingCity,
    required this.shippingPincode,
    required this.items,
    required this.timeline,
  });

  final String id;
  final String orderNumber;
  final String createdAt;
  final String status;
  final String paymentMethod;
  final String paymentStatus;
  final String estimatedDelivery;
  final int total;
  final int deliveryFee;
  final int codFee;
  final int discountTotal;
  final String? awb;
  final String? courier;
  final String shippingName;
  final String shippingPhone;
  final String shippingCity;
  final String shippingPincode;
  final List<GebOrderLine> items;
  final List<GebOrderTimelineStep> timeline;

  factory GebOrderSummary.fromJson(Map<String, Object?> json) {
    int readInt(Object? v) => v is num ? v.round() : 0;
    final ship =
        (json['shipping_address'] as Map<Object?, Object?>?)
            ?.cast<String, Object?>() ??
        const <String, Object?>{};
    final shipment = (json['shipment'] as Map<Object?, Object?>?)
        ?.cast<String, Object?>();
    final rawItems = (json['items'] as List<Object?>?) ?? const <Object?>[];
    final rawTimeline =
        (json['timeline'] as List<Object?>?) ?? const <Object?>[];

    return GebOrderSummary(
      id: (json['id'] as String?) ?? '',
      orderNumber: (json['order_number'] as String?) ?? '',
      createdAt: (json['created_at'] as String?) ?? '',
      status: (json['status'] as String?) ?? 'processing',
      paymentMethod: (json['payment_method'] as String?) ?? 'razorpay',
      paymentStatus: (json['payment_status'] as String?) ?? 'paid',
      estimatedDelivery: (json['estimated_delivery'] as String?) ?? '3–5 days',
      total: readInt(json['total']),
      deliveryFee: readInt(json['delivery_fee']),
      codFee: readInt(json['cod_fee']),
      discountTotal: readInt(json['discount_total']),
      awb: shipment?['awb'] as String?,
      courier: shipment?['courier'] as String?,
      shippingName: (ship['name'] as String?) ?? '',
      shippingPhone: (ship['phone'] as String?) ?? '',
      shippingCity: (ship['city'] as String?) ?? '',
      shippingPincode: (ship['postal_code'] as String?) ?? '',
      items: <GebOrderLine>[
        for (final it in rawItems)
          if (it is Map<Object?, Object?>)
            GebOrderLine.fromJson(it.cast<String, Object?>()),
      ],
      timeline: <GebOrderTimelineStep>[
        for (final st in rawTimeline)
          if (st is Map<Object?, Object?>)
            GebOrderTimelineStep.fromJson(st.cast<String, Object?>()),
      ],
    );
  }
}

class GebReturnItem {
  const GebReturnItem({
    required this.id,
    required this.orderNumber,
    required this.kind,
    required this.reason,
    required this.status,
    required this.reverseAwb,
    required this.exchangeSize,
  });

  final String id;
  final String orderNumber;
  final String kind;
  final String reason;
  final String status;
  final String? reverseAwb;
  final String? exchangeSize;

  factory GebReturnItem.fromJson(Map<String, Object?> json) {
    return GebReturnItem(
      id: (json['id'] as String?) ?? '',
      orderNumber: (json['order_number'] as String?) ?? '',
      kind: (json['kind'] as String?) ?? 'exchange',
      reason: (json['reason'] as String?) ?? '',
      status: (json['status'] as String?) ?? 'pickup_scheduled',
      reverseAwb: json['reverse_awb'] as String?,
      exchangeSize: json['exchange_size'] as String?,
    );
  }
}

class GebSupportTicket {
  const GebSupportTicket({
    required this.id,
    required this.subject,
    required this.category,
    required this.status,
    required this.message,
  });

  final String id;
  final String subject;
  final String category;
  final String status;
  final String message;

  factory GebSupportTicket.fromJson(Map<String, Object?> json) {
    return GebSupportTicket(
      id: (json['id'] as String?) ?? '',
      subject: (json['subject'] as String?) ?? '',
      category: (json['category'] as String?) ?? 'order',
      status: (json['status'] as String?) ?? 'open',
      message: (json['message'] as String?) ?? '',
    );
  }
}

class GebCustomerProfile {
  const GebCustomerProfile({
    required this.id,
    required this.phone,
    required this.email,
    required this.firstName,
    required this.lastName,
  });

  final String id;
  final String phone;
  final String email;
  final String firstName;
  final String lastName;

  String get displayName {
    final full = '$firstName $lastName'.trim();
    return full.isEmpty ? phone : full;
  }

  factory GebCustomerProfile.fromJson(Map<String, Object?> json) {
    return GebCustomerProfile(
      id: (json['id'] as String?) ?? '',
      phone: (json['phone'] as String?) ?? '',
      email: (json['email'] as String?) ?? '',
      firstName: (json['first_name'] as String?) ?? '',
      lastName: (json['last_name'] as String?) ?? '',
    );
  }
}
