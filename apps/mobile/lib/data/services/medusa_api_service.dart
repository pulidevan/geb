import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;

import '../../config/geb_config.dart';
import '../../domain/models/geb_models.dart';

/// Top-level JSON decoder for background Isolate parsing via `compute()`.
List<GebProduct> parseMedusaProductsIsolate(String responseBody) {
  final root = (jsonDecode(responseBody) as Map<Object?, Object?>)
      .cast<String, Object?>();
  final rawList = (root['products'] as List<Object?>?) ?? const <Object?>[];
  return <GebProduct>[
    for (final item in rawList)
      if (item is Map<Object?, Object?>)
        GebProduct.fromMedusaJson(item.cast<String, Object?>()),
  ];
}

class ApiException implements Exception {
  const ApiException(this.message, {this.statusCode});

  final String message;
  final int? statusCode;

  @override
  String toString() => message;
}

/// Stateless HTTP service communicating with the live GEB Medusa v2 backend on Cloud Run.
class MedusaApiService {
  MedusaApiService({http.Client? httpClient})
    : _client = httpClient ?? http.Client();

  final http.Client _client;

  static const String _productFields =
      'id,handle,title,description,thumbnail,created_at,+metadata,*images,'
      '*categories,*collection,*variants.calculated_price,'
      '+variants.inventory_quantity,+variants.metadata,*variants.options,'
      '*variants.options.option';

  static const String _cartFields =
      'id,email,total,item_subtotal,discount_total,shipping_total,'
      '*items,*items.variant,*items.product,*promotions,*payment_collection,'
      '*payment_collection.payment_sessions';

  Map<String, String> _headers({String? bearerToken}) {
    return <String, String>{
      HttpHeaders.acceptHeader: 'application/json',
      HttpHeaders.contentTypeHeader: 'application/json; charset=UTF-8',
      'x-publishable-api-key': GebConfig.publishableKey,
      if (bearerToken != null && bearerToken.isNotEmpty)
        HttpHeaders.authorizationHeader: 'Bearer $bearerToken',
    };
  }

  Uri _uri(String path, [Map<String, String>? query]) {
    final base = Uri.parse('${GebConfig.backendUrl}$path');
    if (query == null || query.isEmpty) return base;
    return base.replace(queryParameters: query);
  }

  Map<String, Object?> _decodeObject(http.Response res) {
    if (res.body.isEmpty) return const <String, Object?>{};
    final decoded = jsonDecode(res.body);
    if (decoded is Map<Object?, Object?>) {
      return decoded.cast<String, Object?>();
    }
    return const <String, Object?>{};
  }

  void _ensureSuccess(http.Response res, String fallbackError) {
    if (res.statusCode >= 200 && res.statusCode < 300) return;
    var msg = fallbackError;
    try {
      final obj = _decodeObject(res);
      if (obj['message'] is String && (obj['message'] as String).isNotEmpty) {
        msg = obj['message'] as String;
      }
    } catch (_) {
      // Keep fallbackError
    }
    throw ApiException(msg, statusCode: res.statusCode);
  }

  Future<({String regionId, StorePolicies policies})> fetchIndiaRegion() async {
    final res = await _client.get(_uri('/store/regions'), headers: _headers());
    _ensureSuccess(res, 'Could not load store region.');
    final body = _decodeObject(res);
    final regions = (body['regions'] as List<Object?>?) ?? const <Object?>[];
    Map<String, Object?>? chosen;
    for (final r in regions) {
      if (r is Map<Object?, Object?>) {
        final rm = r.cast<String, Object?>();
        chosen ??= rm;
        if (rm['currency_code'] == 'inr') {
          chosen = rm;
          break;
        }
      }
    }
    if (chosen == null) {
      throw const ApiException('No active store region configured.');
    }
    final meta = (chosen['metadata'] as Map<Object?, Object?>?)
        ?.cast<String, Object?>();
    return (
      regionId: (chosen['id'] as String?) ?? '',
      policies: StorePolicies.fromMetadata(meta),
    );
  }

  Future<List<GebProduct>> fetchProducts(String regionId) async {
    final res = await _client.get(
      _uri('/store/products', <String, String>{
        'region_id': regionId,
        'limit': '100',
        'fields': _productFields,
      }),
      headers: _headers(),
    );
    _ensureSuccess(res, 'Failed to load GEB catalog.');
    if (res.body.length < 8192) {
      return parseMedusaProductsIsolate(res.body);
    }
    return compute(parseMedusaProductsIsolate, res.body);
  }

  Future<Map<String, ({int count, int stars})>> fetchReviewSummaries() async {
    final res = await _client.get(
      _uri('/store/review-summaries'),
      headers: _headers(),
    );
    if (res.statusCode != 200) {
      return const <String, ({int count, int stars})>{};
    }
    final body = _decodeObject(res);
    final raw =
        (body['summaries'] as Map<Object?, Object?>?) ??
        const <Object?, Object?>{};
    final out = <String, ({int count, int stars})>{};
    for (final entry in raw.entries) {
      if (entry.key is String && entry.value is Map<Object?, Object?>) {
        final vm = (entry.value as Map<Object?, Object?>)
            .cast<String, Object?>();
        final c = vm['count'] is num ? (vm['count'] as num).round() : 0;
        final s = vm['stars'] is num ? (vm['stars'] as num).round() : 0;
        out[entry.key as String] = (count: c, stars: s);
      }
    }
    return out;
  }

  Future<List<GebProductReview>> fetchProductReviews(String handle) async {
    final res = await _client.get(
      _uri('/store/products-reviews/${Uri.encodeComponent(handle)}'),
      headers: _headers(),
    );
    if (res.statusCode != 200) return const <GebProductReview>[];
    final body = _decodeObject(res);
    final list = (body['reviews'] as List<Object?>?) ?? const <Object?>[];
    return <GebProductReview>[
      for (final r in list)
        if (r is Map<Object?, Object?>)
          GebProductReview.fromJson(r.cast<String, Object?>()),
    ];
  }

  Future<void> submitProductReview({
    required String handle,
    required String authorName,
    required int rating,
    required String title,
    required String body,
    required String fitFeedback,
    String? token,
  }) async {
    final res = await _client.post(
      _uri('/store/products-reviews/${Uri.encodeComponent(handle)}'),
      headers: _headers(bearerToken: token),
      body: jsonEncode(<String, Object?>{
        'author_name': authorName,
        'rating': rating,
        'title': title,
        'body': body,
        'fit_feedback': fitFeedback,
      }),
    );
    _ensureSuccess(res, 'Could not submit review.');
  }

  Future<void> subscribeBackInStock({
    required String productHandle,
    required String productTitle,
    required String colour,
    required String size,
    required String phone,
  }) async {
    final res = await _client.post(
      _uri('/store/back-in-stock'),
      headers: _headers(),
      body: jsonEncode(<String, Object?>{
        'product_handle': productHandle,
        'product_title': productTitle,
        'colour': colour,
        'size': size,
        'phone': phone,
      }),
    );
    _ensureSuccess(res, 'Could not register WhatsApp restock alert.');
  }

  // Cart & Checkout ---------------------------------------------------------

  Future<GebCart> createCart(String regionId, {String? token}) async {
    final res = await _client.post(
      _uri('/store/carts', <String, String>{'fields': _cartFields}),
      headers: _headers(bearerToken: token),
      body: jsonEncode(<String, Object?>{'region_id': regionId}),
    );
    _ensureSuccess(res, 'Could not create shopping bag.');
    final cartMap =
        (_decodeObject(res)['cart'] as Map<Object?, Object?>?)
            ?.cast<String, Object?>() ??
        const <String, Object?>{};
    return GebCart.fromMedusaJson(cartMap);
  }

  Future<GebCart> fetchCart(String cartId, {String? token}) async {
    final res = await _client.get(
      _uri('/store/carts/${Uri.encodeComponent(cartId)}', <String, String>{
        'fields': _cartFields,
      }),
      headers: _headers(bearerToken: token),
    );
    _ensureSuccess(res, 'Could not load shopping bag.');
    final cartMap =
        (_decodeObject(res)['cart'] as Map<Object?, Object?>?)
            ?.cast<String, Object?>() ??
        const <String, Object?>{};
    return GebCart.fromMedusaJson(cartMap);
  }

  Future<GebCart> addLineItem({
    required String cartId,
    required String variantId,
    int quantity = 1,
    String? token,
  }) async {
    final res = await _client.post(
      _uri(
        '/store/carts/${Uri.encodeComponent(cartId)}/line-items',
        <String, String>{'fields': _cartFields},
      ),
      headers: _headers(bearerToken: token),
      body: jsonEncode(<String, Object?>{
        'variant_id': variantId,
        'quantity': quantity,
      }),
    );
    _ensureSuccess(res, 'Could not add item to bag.');
    final cartMap =
        (_decodeObject(res)['cart'] as Map<Object?, Object?>?)
            ?.cast<String, Object?>() ??
        const <String, Object?>{};
    return GebCart.fromMedusaJson(cartMap);
  }

  Future<GebCart> updateLineItem({
    required String cartId,
    required String lineId,
    required int quantity,
    String? token,
  }) async {
    final res = await _client.post(
      _uri(
        '/store/carts/${Uri.encodeComponent(cartId)}/line-items/${Uri.encodeComponent(lineId)}',
        <String, String>{'fields': _cartFields},
      ),
      headers: _headers(bearerToken: token),
      body: jsonEncode(<String, Object?>{'quantity': quantity}),
    );
    _ensureSuccess(res, 'Could not update quantity.');
    final cartMap =
        (_decodeObject(res)['cart'] as Map<Object?, Object?>?)
            ?.cast<String, Object?>() ??
        const <String, Object?>{};
    return GebCart.fromMedusaJson(cartMap);
  }

  Future<GebCart> deleteLineItem({
    required String cartId,
    required String lineId,
    String? token,
  }) async {
    final res = await _client.delete(
      _uri(
        '/store/carts/${Uri.encodeComponent(cartId)}/line-items/${Uri.encodeComponent(lineId)}',
      ),
      headers: _headers(bearerToken: token),
    );
    _ensureSuccess(res, 'Could not remove item.');
    return fetchCart(cartId, token: token);
  }

  Future<GebCart> applyPromoCode({
    required String cartId,
    required String code,
    String? token,
  }) async {
    final res = await _client.post(
      _uri(
        '/store/carts/${Uri.encodeComponent(cartId)}/promotions',
        <String, String>{'fields': _cartFields},
      ),
      headers: _headers(bearerToken: token),
      body: jsonEncode(<String, Object?>{
        'promo_codes': <String>[code.trim().toUpperCase()],
      }),
    );
    _ensureSuccess(res, 'That coupon code is invalid or expired.');
    final cartMap =
        (_decodeObject(res)['cart'] as Map<Object?, Object?>?)
            ?.cast<String, Object?>() ??
        const <String, Object?>{};
    return GebCart.fromMedusaJson(cartMap);
  }

  Future<void> updateCartAddress({
    required String cartId,
    required String fullName,
    required String phoneE164,
    required String address1,
    required String city,
    required String state,
    required String pincode,
    String? email,
    String? gstin,
    required String paymentPreference,
    String? token,
  }) async {
    final parts = fullName.trim().split(RegExp(r'\s+'));
    final firstName = parts.isNotEmpty ? parts.first : 'GEB';
    final lastName = parts.length > 1 ? parts.sublist(1).join(' ') : '';

    final addr = <String, Object?>{
      'first_name': firstName,
      'last_name': lastName,
      'phone': phoneE164,
      'address_1': address1.trim(),
      'city': city.trim(),
      'province': state.trim(),
      'postal_code': pincode.trim(),
      'country_code': 'in',
    };

    final res = await _client.post(
      _uri('/store/carts/${Uri.encodeComponent(cartId)}'),
      headers: _headers(bearerToken: token),
      body: jsonEncode(<String, Object?>{
        if (email != null && email.trim().isNotEmpty) 'email': email.trim(),
        'shipping_address': addr,
        'billing_address': addr,
        'metadata': <String, Object?>{
          'gstin': (gstin != null && gstin.trim().isNotEmpty)
              ? gstin.trim().toUpperCase()
              : null,
          'payment_preference': paymentPreference,
        },
      }),
    );
    _ensureSuccess(res, 'Could not save delivery address.');
  }

  Future<
    ({
      List<({String id, String name, int amount})> delivery,
      String? codFeeOptionId,
    })
  >
  fetchCartShippingOptions(String cartId) async {
    final res = await _client.get(
      _uri('/store/shipping-options', <String, String>{'cart_id': cartId}),
      headers: _headers(),
    );
    _ensureSuccess(res, 'Could not load shipping options.');
    final body = _decodeObject(res);
    final raw =
        (body['shipping_options'] as List<Object?>?) ?? const <Object?>[];
    String? codFeeId;
    final delivery = <({String id, String name, int amount})>[];

    for (final so in raw) {
      if (so is! Map<Object?, Object?>) continue;
      final sm = so.cast<String, Object?>();
      final id = (sm['id'] as String?) ?? '';
      final name = (sm['name'] as String?) ?? 'Standard Delivery';
      final typeObj = (sm['type'] as Map<Object?, Object?>?)
          ?.cast<String, Object?>();
      final code = (typeObj?['code'] as String?) ?? '';
      final amount = sm['amount'] is num ? (sm['amount'] as num).round() : 0;

      if (code == 'cod_fee' ||
          name.toLowerCase().contains('cash on delivery fee')) {
        codFeeId = id;
      } else {
        delivery.add((id: id, name: name, amount: amount));
      }
    }
    return (delivery: delivery, codFeeOptionId: codFeeId);
  }

  Future<void> setCheckoutShipping({
    required String cartId,
    required List<String> optionIds,
  }) async {
    final res = await _client.post(
      _uri('/store/carts/${Uri.encodeComponent(cartId)}/checkout-shipping'),
      headers: _headers(),
      body: jsonEncode(<String, Object?>{'option_ids': optionIds}),
    );
    _ensureSuccess(res, 'Could not configure shipping method.');
  }

  Future<({String sessionId, Map<String, Object?> sessionData, int totalInr})>
  initiatePaymentSession({
    required String cartId,
    required String providerId,
  }) async {
    // 1. Ensure payment_collection exists on cart
    final cartRes = await _client.get(
      _uri('/store/carts/${Uri.encodeComponent(cartId)}', <String, String>{
        'fields': _cartFields,
      }),
      headers: _headers(),
    );
    _ensureSuccess(cartRes, 'Could not load cart before payment.');
    final cartObj =
        (_decodeObject(cartRes)['cart'] as Map<Object?, Object?>?)
            ?.cast<String, Object?>() ??
        const <String, Object?>{};
    final totalInr = cartObj['total'] is num
        ? (cartObj['total'] as num).round()
        : 0;

    var payColId =
        ((cartObj['payment_collection'] as Map<Object?, Object?>?)
                ?.cast<String, Object?>())?['id']
            as String?;

    if (payColId == null || payColId.isEmpty) {
      final pcRes = await _client.post(
        _uri('/store/payment-collections'),
        headers: _headers(),
        body: jsonEncode(<String, Object?>{'cart_id': cartId}),
      );
      _ensureSuccess(pcRes, 'Could not create payment collection.');
      final pcObj =
          (_decodeObject(pcRes)['payment_collection'] as Map<Object?, Object?>?)
              ?.cast<String, Object?>();
      payColId = (pcObj?['id'] as String?) ?? '';
    }

    // 2. Initiate session on payment_collection
    final sessRes = await _client.post(
      _uri(
        '/store/payment-collections/${Uri.encodeComponent(payColId)}/payment-sessions',
      ),
      headers: _headers(),
      body: jsonEncode(<String, Object?>{'provider_id': providerId}),
    );
    _ensureSuccess(sessRes, 'Could not start payment session.');
    final updatedPc =
        (_decodeObject(sessRes)['payment_collection'] as Map<Object?, Object?>?)
            ?.cast<String, Object?>();
    final sessions =
        (updatedPc?['payment_sessions'] as List<Object?>?) ?? const <Object?>[];

    for (final s in sessions) {
      if (s is Map<Object?, Object?>) {
        final sm = s.cast<String, Object?>();
        if (sm['provider_id'] == providerId) {
          final data =
              (sm['data'] as Map<Object?, Object?>?)?.cast<String, Object?>() ??
              const <String, Object?>{};
          return (
            sessionId: (sm['id'] as String?) ?? '',
            sessionData: data,
            totalInr: totalInr,
          );
        }
      }
    }
    throw const ApiException('Payment session did not initialize.');
  }

  Future<GebOrderSummary> verifyRazorpayPayment({
    required String cartId,
    required String sessionId,
    required String razorpayOrderId,
    String paymentMethod = 'upi',
  }) async {
    final res = await _client.post(
      _uri('/store/payments/razorpay/verify'),
      headers: _headers(),
      body: jsonEncode(<String, Object?>{
        'cart_id': cartId,
        'session_id': sessionId,
        'razorpay_order_id': razorpayOrderId,
        'payment_method': paymentMethod,
      }),
    );
    _ensureSuccess(res, 'Could not verify Razorpay payment.');
    final body = _decodeObject(res);
    final orderMap = (body['order'] as Map<Object?, Object?>?)
        ?.cast<String, Object?>();
    if (orderMap == null) {
      throw const ApiException('Order confirmation missing from response.');
    }
    return GebOrderSummary.fromJson(orderMap);
  }

  Future<({GebOrderSummary order, String? token})> confirmCodOrder({
    required String cartId,
    required String phone,
    String? otpCode,
    String? token,
  }) async {
    final res = await _client.post(
      _uri('/store/payments/cod/confirm'),
      headers: _headers(bearerToken: token),
      body: jsonEncode(<String, Object?>{
        'cart_id': cartId,
        'phone': phone,
        if (otpCode != null && otpCode.isNotEmpty) 'code': otpCode,
      }),
    );
    _ensureSuccess(res, 'Could not confirm Cash on Delivery order.');
    final body = _decodeObject(res);
    final orderMap = (body['order'] as Map<Object?, Object?>?)
        ?.cast<String, Object?>();
    if (orderMap == null) {
      throw const ApiException('Order confirmation missing from COD response.');
    }
    return (
      order: GebOrderSummary.fromJson(orderMap),
      token: body['token'] as String?,
    );
  }

  // Claude AI Concierge -----------------------------------------------------

  Future<
    ({
      String reply,
      List<ConciergeProductPick> picks,
      List<String> followUps,
      String model,
      String mode,
    })
  >
  askConcierge({
    required List<ConciergeTurn> messages,
    String? productHandle,
    String? selectedColour,
    String? selectedSize,
    String? token,
  }) async {
    final res = await _client.post(
      _uri('/store/ai/concierge'),
      headers: _headers(bearerToken: token),
      body: jsonEncode(<String, Object?>{
        'messages': <Map<String, String>>[
          for (final m in messages)
            <String, String>{'role': m.role, 'content': m.content},
        ],
        'product_handle': productHandle,
        'selected_colour': selectedColour,
        'selected_size': selectedSize,
      }),
    );
    _ensureSuccess(res, 'GEB AI Stylist is momentarily busy.');
    final body = _decodeObject(res);
    final rawPicks =
        (body['recommendedProducts'] as List<Object?>?) ?? const <Object?>[];
    final rawFollow =
        (body['followUps'] as List<Object?>?) ?? const <Object?>[];

    return (
      reply: (body['reply'] as String?) ?? '',
      picks: <ConciergeProductPick>[
        for (final p in rawPicks)
          if (p is Map<Object?, Object?>)
            ConciergeProductPick.fromJson(p.cast<String, Object?>()),
      ],
      followUps: <String>[
        for (final f in rawFollow)
          if (f is String && f.isNotEmpty) f,
      ],
      model: (body['model'] as String?) ?? 'anthropic/claude-sonnet-5.5',
      mode: (body['mode'] as String?) ?? 'live',
    );
  }

  // Auth, Account Hub, Returns & Order Tracking -----------------------------

  Future<({String phone, bool testMode, String? devOtp})> sendPhoneOtp({
    required String phone,
    String purpose = 'login',
  }) async {
    final res = await _client.post(
      _uri('/store/auth/otp/send'),
      headers: _headers(),
      body: jsonEncode(<String, Object?>{'phone': phone, 'purpose': purpose}),
    );
    _ensureSuccess(res, 'Could not send OTP.');
    final body = _decodeObject(res);
    return (
      phone: (body['phone'] as String?) ?? phone,
      testMode: body['test_mode'] == true,
      devOtp: body['dev_otp'] as String?,
    );
  }

  Future<String> verifyPhoneOtp({
    required String phone,
    required String code,
    String? cartId,
  }) async {
    final res = await _client.post(
      _uri('/store/auth/otp/verify'),
      headers: _headers(),
      body: jsonEncode(<String, Object?>{
        'phone': phone,
        'code': code.trim(),
        if (cartId != null && cartId.isNotEmpty) 'cart_id': cartId,
      }),
    );
    _ensureSuccess(res, 'Invalid or expired OTP.');
    final token = _decodeObject(res)['token'] as String?;
    if (token == null || token.isEmpty) {
      throw const ApiException('Authentication token missing.');
    }
    return token;
  }

  Future<GebCustomerProfile?> fetchCurrentCustomer(String token) async {
    final res = await _client.get(
      _uri('/store/customers/me'),
      headers: _headers(bearerToken: token),
    );
    if (res.statusCode != 200) return null;
    final cust = (_decodeObject(res)['customer'] as Map<Object?, Object?>?)
        ?.cast<String, Object?>();
    return cust != null ? GebCustomerProfile.fromJson(cust) : null;
  }

  Future<List<GebOrderSummary>> fetchCustomerOrders(String token) async {
    final res = await _client.get(
      _uri('/store/customers/me/orders-summary'),
      headers: _headers(bearerToken: token),
    );
    if (res.statusCode != 200) return const <GebOrderSummary>[];
    final raw =
        (_decodeObject(res)['orders'] as List<Object?>?) ?? const <Object?>[];
    return <GebOrderSummary>[
      for (final o in raw)
        if (o is Map<Object?, Object?>)
          GebOrderSummary.fromJson(o.cast<String, Object?>()),
    ];
  }

  Future<
    ({
      int loyaltyBalance,
      List<GebReturnItem> returns,
      List<GebSupportTicket> tickets,
    })
  >
  fetchCustomerHub(String token) async {
    final res = await _client.get(
      _uri('/store/customers/me/hub'),
      headers: _headers(bearerToken: token),
    );
    if (res.statusCode != 200) {
      return (
        loyaltyBalance: 0,
        returns: const <GebReturnItem>[],
        tickets: const <GebSupportTicket>[],
      );
    }
    final body = _decodeObject(res);
    final loyalty = (body['loyalty'] as Map<Object?, Object?>?)
        ?.cast<String, Object?>();
    final balance = loyalty?['balance'] is num
        ? (loyalty!['balance'] as num).round()
        : 0;
    final rawReturns = (body['returns'] as List<Object?>?) ?? const <Object?>[];
    final rawTickets = (body['tickets'] as List<Object?>?) ?? const <Object?>[];

    return (
      loyaltyBalance: balance,
      returns: <GebReturnItem>[
        for (final r in rawReturns)
          if (r is Map<Object?, Object?>)
            GebReturnItem.fromJson(r.cast<String, Object?>()),
      ],
      tickets: <GebSupportTicket>[
        for (final t in rawTickets)
          if (t is Map<Object?, Object?>)
            GebSupportTicket.fromJson(t.cast<String, Object?>()),
      ],
    );
  }

  Future<GebReturnItem> requestReturnOrExchange({
    required String token,
    required String orderId,
    required String kind,
    required String reason,
    String? exchangeSize,
  }) async {
    final res = await _client.post(
      _uri('/store/customers/me/returns'),
      headers: _headers(bearerToken: token),
      body: jsonEncode(<String, Object?>{
        'order_id': orderId,
        'kind': kind,
        'reason': reason,
        if (exchangeSize != null && exchangeSize.isNotEmpty)
          'exchange_size': exchangeSize,
      }),
    );
    _ensureSuccess(res, 'Could not book return or size exchange.');
    final ret = (_decodeObject(res)['return_request'] as Map<Object?, Object?>?)
        ?.cast<String, Object?>();
    if (ret == null) {
      throw const ApiException('Return confirmation missing.');
    }
    return GebReturnItem.fromJson(ret);
  }

  Future<GebSupportTicket> createSupportTicket({
    required String token,
    required String subject,
    required String category,
    required String message,
  }) async {
    final res = await _client.post(
      _uri('/store/customers/me/tickets'),
      headers: _headers(bearerToken: token),
      body: jsonEncode(<String, Object?>{
        'subject': subject,
        'category': category,
        'message': message,
      }),
    );
    _ensureSuccess(res, 'Could not create support ticket.');
    final ticket = (_decodeObject(res)['ticket'] as Map<Object?, Object?>?)
        ?.cast<String, Object?>();
    if (ticket == null) {
      throw const ApiException('Ticket confirmation missing.');
    }
    return GebSupportTicket.fromJson(ticket);
  }

  Future<GebOrderSummary> trackGuestOrder({
    required String orderRef,
    required String phone,
  }) async {
    final res = await _client.get(
      _uri('/store/orders/track', <String, String>{
        'order': orderRef.trim(),
        'phone': phone.trim(),
      }),
      headers: _headers(),
    );
    _ensureSuccess(res, 'No matching order found for that number and phone.');
    final orderMap = (_decodeObject(res)['order'] as Map<Object?, Object?>?)
        ?.cast<String, Object?>();
    if (orderMap == null) {
      throw const ApiException('Order not found.');
    }
    return GebOrderSummary.fromJson(orderMap);
  }
}
