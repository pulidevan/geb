import '../../domain/models/geb_models.dart';
import '../services/local_storage_service.dart';
import '../services/medusa_api_service.dart';
import 'catalog_repository.dart';

/// Manages Medusa shopping bag, promo codes, Razorpay checkout, and OTP-verified COD checkout.
class CartRepository {
  CartRepository({
    required this._api,
    required this._storage,
    required this._catalogRepository,
  });

  final MedusaApiService _api;
  final LocalStorageService _storage;
  final CatalogRepository _catalogRepository;

  Future<GebCart?> loadExistingCart() async {
    final id = await _storage.getCartId();
    if (id == null || id.isEmpty) return null;
    final token = await _storage.getCustomerToken();
    try {
      return await _api.fetchCart(id, token: token);
    } catch (_) {
      await _storage.setCartId(null);
      return null;
    }
  }

  Future<GebCart> _ensureCart() async {
    final existing = await loadExistingCart();
    if (existing != null) return existing;
    final regionId = await _catalogRepository.ensureRegionId();
    final token = await _storage.getCustomerToken();
    final created = await _api.createCart(regionId, token: token);
    await _storage.setCartId(created.id);
    return created;
  }

  Future<GebCart> addVariant(String variantId, {int quantity = 1}) async {
    final cart = await _ensureCart();
    final token = await _storage.getCustomerToken();
    return _api.addLineItem(
      cartId: cart.id,
      variantId: variantId,
      quantity: quantity,
      token: token,
    );
  }

  Future<GebCart> updateQuantity(String lineId, int quantity) async {
    final cart = await _ensureCart();
    final token = await _storage.getCustomerToken();
    if (quantity <= 0) {
      return _api.deleteLineItem(cartId: cart.id, lineId: lineId, token: token);
    }
    return _api.updateLineItem(
      cartId: cart.id,
      lineId: lineId,
      quantity: quantity,
      token: token,
    );
  }

  Future<GebCart> removeLine(String lineId) async {
    final cart = await _ensureCart();
    final token = await _storage.getCustomerToken();
    return _api.deleteLineItem(cartId: cart.id, lineId: lineId, token: token);
  }

  Future<GebCart> applyCoupon(String code) async {
    final cart = await _ensureCart();
    final token = await _storage.getCustomerToken();
    return _api.applyPromoCode(cartId: cart.id, code: code, token: token);
  }

  /// Configures address + atomic shipping/COD fee and initiates Razorpay or COD payment session.
  Future<
    ({
      String cartId,
      String sessionId,
      String razorpayOrderId,
      int totalInr,
      String phoneE164,
    })
  >
  prepareCheckout({
    required String fullName,
    required String phone10,
    required String address1,
    required String city,
    required String state,
    required String pincode,
    String? email,
    String? gstin,
    required String paymentMethod, // 'razorpay' | 'cod'
  }) async {
    final cart = await _ensureCart();
    final token = await _storage.getCustomerToken();
    final phoneE164 = '+91$phone10';

    await _api.updateCartAddress(
      cartId: cart.id,
      fullName: fullName,
      phoneE164: phoneE164,
      address1: address1,
      city: city,
      state: state,
      pincode: pincode,
      email: email,
      gstin: gstin,
      paymentPreference: paymentMethod,
      token: token,
    );

    final shipOpts = await _api.fetchCartShippingOptions(cart.id);
    if (shipOpts.delivery.isEmpty) {
      throw const ApiException(
        'No shipping option available for this address.',
      );
    }
    final chosenDeliveryId = shipOpts.delivery.first.id;
    final optionIds = <String>[
      chosenDeliveryId,
      if (paymentMethod == 'cod' && shipOpts.codFeeOptionId != null)
        shipOpts.codFeeOptionId!,
    ];

    await _api.setCheckoutShipping(cartId: cart.id, optionIds: optionIds);

    final providerId = paymentMethod == 'cod'
        ? 'pp_cod_cod'
        : 'pp_razorpay_razorpay';
    final session = await _api.initiatePaymentSession(
      cartId: cart.id,
      providerId: providerId,
    );

    final rzpOrderId =
        (session.sessionData['razorpay_order_id'] as String?) ?? '';

    return (
      cartId: cart.id,
      sessionId: session.sessionId,
      razorpayOrderId: rzpOrderId,
      totalInr: session.totalInr,
      phoneE164: phoneE164,
    );
  }

  Future<GebOrderSummary> completeRazorpay({
    required String cartId,
    required String sessionId,
    required String razorpayOrderId,
    String paymentMethod = 'upi',
  }) async {
    final order = await _api.verifyRazorpayPayment(
      cartId: cartId,
      sessionId: sessionId,
      razorpayOrderId: razorpayOrderId,
      paymentMethod: paymentMethod,
    );
    await _storage.setCartId(null);
    return order;
  }

  Future<({String? devOtp, bool testMode})> sendCodOtp(String phoneE164) async {
    final res = await _api.sendPhoneOtp(phone: phoneE164, purpose: 'cod');
    return (devOtp: res.devOtp, testMode: res.testMode);
  }

  Future<GebOrderSummary> completeCod({
    required String cartId,
    required String phoneE164,
    required String otpCode,
  }) async {
    final existingToken = await _storage.getCustomerToken();
    final res = await _api.confirmCodOrder(
      cartId: cartId,
      phone: phoneE164,
      otpCode: otpCode,
      token: existingToken,
    );
    if (res.token != null && res.token!.isNotEmpty) {
      await _storage.setCustomerToken(res.token);
    }
    await _storage.setCartId(null);
    return res.order;
  }
}
