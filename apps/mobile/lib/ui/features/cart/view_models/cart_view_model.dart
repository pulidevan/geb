import 'package:flutter/foundation.dart';

import '../../../../data/repositories/cart_repository.dart';
import '../../../../domain/models/geb_models.dart';

class CartViewModel extends ChangeNotifier {
  CartViewModel({required this._repository});

  final CartRepository _repository;

  GebCart? _cart;
  bool _isBusy = false;
  String? _error;
  String? _couponNotice;

  GebCart? get cart => _cart;
  bool get isBusy => _isBusy;
  String? get error => _error;
  String? get couponNotice => _couponNotice;
  int get itemCount => _cart?.itemCount ?? 0;

  Future<void> initialize() async {
    try {
      _cart = await _repository.loadExistingCart();
      notifyListeners();
    } catch (_) {
      // Ignore empty initial cart
    }
  }

  Future<bool> addToBag(String variantId) async {
    _isBusy = true;
    _error = null;
    notifyListeners();
    try {
      _cart = await _repository.addVariant(variantId);
      return true;
    } catch (e) {
      _error = e.toString();
      return false;
    } finally {
      _isBusy = false;
      notifyListeners();
    }
  }

  Future<void> changeQuantity(String lineId, int nextQty) async {
    _isBusy = true;
    _error = null;
    notifyListeners();
    try {
      _cart = await _repository.updateQuantity(lineId, nextQty);
    } catch (e) {
      _error = e.toString();
    } finally {
      _isBusy = false;
      notifyListeners();
    }
  }

  Future<void> removeItem(String lineId) async {
    _isBusy = true;
    _error = null;
    notifyListeners();
    try {
      _cart = await _repository.removeLine(lineId);
    } catch (e) {
      _error = e.toString();
    } finally {
      _isBusy = false;
      notifyListeners();
    }
  }

  Future<void> applyCoupon(String code) async {
    final trimmed = code.trim();
    if (trimmed.isEmpty) return;
    _isBusy = true;
    _error = null;
    _couponNotice = null;
    notifyListeners();
    try {
      _cart = await _repository.applyCoupon(trimmed);
      _couponNotice = '${trimmed.toUpperCase()} applied.';
    } catch (e) {
      _error = e.toString();
    } finally {
      _isBusy = false;
      notifyListeners();
    }
  }

  Future<
    ({
      String cartId,
      String sessionId,
      String razorpayOrderId,
      int totalInr,
      String phoneE164,
    })?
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
    required String paymentMethod,
  }) async {
    _isBusy = true;
    _error = null;
    notifyListeners();
    try {
      return await _repository.prepareCheckout(
        fullName: fullName,
        phone10: phone10,
        address1: address1,
        city: city,
        state: state,
        pincode: pincode,
        email: email,
        gstin: gstin,
        paymentMethod: paymentMethod,
      );
    } catch (e) {
      _error = e.toString();
      return null;
    } finally {
      _isBusy = false;
      notifyListeners();
    }
  }

  Future<GebOrderSummary?> completeRazorpayCheckout({
    required String cartId,
    required String sessionId,
    required String razorpayOrderId,
  }) async {
    _isBusy = true;
    _error = null;
    notifyListeners();
    try {
      final order = await _repository.completeRazorpay(
        cartId: cartId,
        sessionId: sessionId,
        razorpayOrderId: razorpayOrderId,
      );
      _cart = null;
      return order;
    } catch (e) {
      _error = e.toString();
      return null;
    } finally {
      _isBusy = false;
      notifyListeners();
    }
  }

  Future<String?> sendCodOtp(String phoneE164) async {
    try {
      final res = await _repository.sendCodOtp(phoneE164);
      return res.devOtp;
    } catch (e) {
      _error = e.toString();
      notifyListeners();
      return null;
    }
  }

  Future<GebOrderSummary?> completeCodCheckout({
    required String cartId,
    required String phoneE164,
    required String otpCode,
  }) async {
    _isBusy = true;
    _error = null;
    notifyListeners();
    try {
      final order = await _repository.completeCod(
        cartId: cartId,
        phoneE164: phoneE164,
        otpCode: otpCode,
      );
      _cart = null;
      return order;
    } catch (e) {
      _error = e.toString();
      return null;
    } finally {
      _isBusy = false;
      notifyListeners();
    }
  }
}
